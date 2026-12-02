package com.nexus.navigation;

import com.nexus.realtime.Topics;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import org.springframework.web.socket.messaging.SessionUnsubscribeEvent;

/** Ties active routes to STOMP subscriptions (API.md §7.2, IMPLEMENTATION_PLAN T16.3). */
@Component
public class RouteSubscriptionListener {

    private final ActiveRouteRegistry activeRouteRegistry;

    public RouteSubscriptionListener(ActiveRouteRegistry activeRouteRegistry) {
        this.activeRouteRegistry = activeRouteRegistry;
    }

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Topics.routeId(accessor.getDestination()).ifPresent(routeId ->
                activeRouteRegistry.subscribed(routeId, accessor.getSessionId(), accessor.getSubscriptionId()));
    }

    @EventListener
    public void onUnsubscribe(SessionUnsubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        activeRouteRegistry.unsubscribed(accessor.getSessionId(), accessor.getSubscriptionId());
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        activeRouteRegistry.disconnected(event.getSessionId());
    }
}
