package com.nexus.realtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexus.common.config.NexusProperties;
import java.util.List;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.converter.MessageConverter;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

/**
 * STOMP over native WebSocket at {@code /ws} (API.md §7.1): origin check, in-memory simple broker
 * on {@code /topic} with 10 s heartbeats, no application destinations, inbound frame guard, and
 * frame/connection limits.
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfiguration implements WebSocketMessageBrokerConfigurer {

    static final long HEARTBEAT_MILLIS = 10_000;
    static final int MAX_FRAME_BYTES = 16 * 1024;

    private final NexusProperties properties;
    private final InboundFrameGuard inboundFrameGuard;
    private final ConnectionLimitHandshakeInterceptor connectionLimitInterceptor;
    private final ObjectMapper objectMapper;

    public WebSocketConfiguration(
            NexusProperties properties,
            InboundFrameGuard inboundFrameGuard,
            ConnectionLimitHandshakeInterceptor connectionLimitInterceptor,
            ObjectMapper objectMapper) {
        this.properties = properties;
        this.inboundFrameGuard = inboundFrameGuard;
        this.connectionLimitInterceptor = connectionLimitInterceptor;
        this.objectMapper = objectMapper;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOrigins(properties.security().allowedOrigins().toArray(String[]::new))
                .addInterceptors(connectionLimitInterceptor);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        ThreadPoolTaskScheduler heartbeatScheduler = new ThreadPoolTaskScheduler();
        heartbeatScheduler.setPoolSize(1);
        heartbeatScheduler.setThreadNamePrefix("stomp-heartbeat-");
        heartbeatScheduler.initialize();
        registry.enableSimpleBroker("/topic")
                .setHeartbeatValue(new long[] {HEARTBEAT_MILLIS, HEARTBEAT_MILLIS})
                .setTaskScheduler(heartbeatScheduler);
        // No application destination prefix: there are no @MessageMapping handlers (AGENTS.md §9).
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(inboundFrameGuard);
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registration) {
        registration.setMessageSizeLimit(MAX_FRAME_BYTES);
    }

    /** Payloads use the application's ObjectMapper so timestamps are ISO-8601 like REST responses. */
    @Override
    public boolean configureMessageConverters(List<MessageConverter> messageConverters) {
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        converter.setObjectMapper(objectMapper);
        messageConverters.add(converter);
        return false;
    }
}
