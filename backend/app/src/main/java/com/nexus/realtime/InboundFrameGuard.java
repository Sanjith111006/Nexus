package com.nexus.realtime;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

/**
 * Enforces API.md §7.1 on client frames: every SEND is rejected, subscriptions are allowed only to
 * the two documented topic patterns, and a connection may hold at most 20 subscriptions. A
 * rejected frame produces a STOMP ERROR frame and the connection is closed.
 */
@Component
public class InboundFrameGuard implements ChannelInterceptor {

    static final int MAX_SUBSCRIPTIONS_PER_CONNECTION = 20;

    private final Map<String, AtomicInteger> subscriptionsBySession = new ConcurrentHashMap<>();

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        String sessionId = accessor.getSessionId();
        StompCommand command = accessor.getCommand();
        switch (command) {
            case SEND -> throw new MessagingException("Clients cannot send messages.");
            case SUBSCRIBE -> {
                if (!Topics.isAllowed(accessor.getDestination())) {
                    throw new MessagingException("Subscription destination is not allowed.");
                }
                int count = subscriptionsBySession.computeIfAbsent(sessionId, id -> new AtomicInteger()).incrementAndGet();
                if (count > MAX_SUBSCRIPTIONS_PER_CONNECTION) {
                    subscriptionsBySession.get(sessionId).decrementAndGet();
                    throw new MessagingException("Too many subscriptions on this connection.");
                }
            }
            case UNSUBSCRIBE -> subscriptionsBySession.computeIfPresent(sessionId, (id, counter) -> {
                counter.updateAndGet(value -> Math.max(0, value - 1));
                return counter;
            });
            case DISCONNECT -> subscriptionsBySession.remove(sessionId);
            default -> {
                // CONNECT, heartbeats and acknowledgements need no checks.
            }
        }
        return message;
    }

    /** Called when a WebSocket session ends without a DISCONNECT frame. */
    void sessionClosed(String sessionId) {
        subscriptionsBySession.remove(sessionId);
    }
}
