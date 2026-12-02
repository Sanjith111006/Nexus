package com.nexus.realtime;

import com.nexus.common.web.ClientIpResolver;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.server.HandshakeInterceptor;

/** API.md §7.1 / §9: at most 5 concurrent WebSocket connections per client IP. */
@Component
public class ConnectionLimitHandshakeInterceptor implements HandshakeInterceptor {

    static final int MAX_CONNECTIONS_PER_IP = 5;
    static final String CLIENT_IP_ATTRIBUTE = "nexus.clientIp";

    private final ClientIpResolver clientIpResolver;
    private final InboundFrameGuard inboundFrameGuard;
    private final Map<String, AtomicInteger> connectionsByIp = new ConcurrentHashMap<>();

    public ConnectionLimitHandshakeInterceptor(ClientIpResolver clientIpResolver, InboundFrameGuard inboundFrameGuard) {
        this.clientIpResolver = clientIpResolver;
        this.inboundFrameGuard = inboundFrameGuard;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
            Map<String, Object> attributes) {
        InetSocketAddress remote = request.getRemoteAddress();
        String remoteAddress = remote == null || remote.getAddress() == null ? "unknown"
                : remote.getAddress().getHostAddress();
        String clientIp = clientIpResolver.resolve(remoteAddress, request.getHeaders().getFirst("X-Forwarded-For"));
        AtomicInteger connections = connectionsByIp.computeIfAbsent(clientIp, ip -> new AtomicInteger());
        if (connections.incrementAndGet() > MAX_CONNECTIONS_PER_IP) {
            connections.decrementAndGet();
            response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            return false;
        }
        attributes.put(CLIENT_IP_ATTRIBUTE, clientIp);
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
            Exception exception) {
        // Counted in beforeHandshake; released on disconnect.
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        inboundFrameGuard.sessionClosed(event.getSessionId());
        Map<String, Object> attributes = org.springframework.messaging.simp.SimpMessageHeaderAccessor
                .getSessionAttributes(event.getMessage().getHeaders());
        if (attributes == null || !(attributes.get(CLIENT_IP_ATTRIBUTE) instanceof String clientIp)) {
            return;
        }
        connectionsByIp.computeIfPresent(clientIp, (ip, counter) -> counter.decrementAndGet() <= 0 ? null : counter);
    }
}
