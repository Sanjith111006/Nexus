package com.nexus.navigation;

import com.nexus.common.config.NexusProperties;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * In-memory registry of active routes (ARCHITECTURE §6.4, API.md §7.2). Single backend instance,
 * so routes are lost on restart and clients re-request on reconnect.
 *
 * <p>Lifecycle: registered by a route calculation; kept alive by a STOMP subscription to its
 * topic; removed on unsubscribe, on disconnect of the subscribing session, on replacement via
 * {@code previousRouteId}, after the TTL (2 h), or after 2 min if nobody ever subscribed.
 */
@Component
public class ActiveRouteRegistry {

    static final Duration UNSUBSCRIBED_TTL = Duration.ofMinutes(2);
    private static final Duration DEFAULT_TTL = Duration.ofHours(2);

    private final Map<UUID, Entry> routes = new ConcurrentHashMap<>();
    private final Clock clock;
    private final Duration ttl;

    public ActiveRouteRegistry(Clock clock, NexusProperties properties) {
        this.clock = clock;
        this.ttl = properties.activeRouteTtl() == null ? DEFAULT_TTL : properties.activeRouteTtl();
    }

    /** Registers a new route under a random UUID and returns it. */
    public ActiveRoute register(
            long buildingId,
            long sourceNodeId,
            long destinationNodeId,
            Long destinationLocationId,
            Algorithm algorithm,
            com.nexus.routing.model.NavigationPreferences preferences,
            List<Long> edgeIds,
            Long userId) {
        ActiveRoute route = new ActiveRoute(UUID.randomUUID(), buildingId, sourceNodeId, destinationNodeId,
                destinationLocationId, algorithm, preferences, java.util.Set.copyOf(edgeIds), userId, clock.instant());
        routes.put(route.routeId(), new Entry(route, null));
        return route;
    }

    public Optional<ActiveRoute> find(UUID routeId) {
        return Optional.ofNullable(routes.get(routeId)).map(Entry::route);
    }

    public void remove(UUID routeId) {
        routes.remove(routeId);
    }

    /** Active routes whose path uses the edge. */
    public List<ActiveRoute> findUsingEdge(long edgeId) {
        return routes.values().stream()
                .map(Entry::route)
                .filter(route -> route.edgeIds().contains(edgeId))
                .toList();
    }

    public int countUsingEdge(long edgeId) {
        return findUsingEdge(edgeId).size();
    }

    /** A client subscribed to {@code /topic/routes/{routeId}}; keeps the route until the TTL. */
    public void subscribed(UUID routeId, String sessionId, String subscriptionId) {
        routes.computeIfPresent(routeId, (id, entry) -> new Entry(entry.route(), new Subscriber(sessionId, subscriptionId)));
    }

    /** The client unsubscribed; its route is no longer needed. */
    public void unsubscribed(String sessionId, String subscriptionId) {
        Subscriber subscriber = new Subscriber(sessionId, subscriptionId);
        routes.values().removeIf(entry -> subscriber.equals(entry.subscriber()));
    }

    /** The WebSocket session ended; all routes it was following are removed. */
    public void disconnected(String sessionId) {
        routes.values().removeIf(entry -> entry.subscriber() != null && entry.subscriber().sessionId().equals(sessionId));
    }

    public int size() {
        return routes.size();
    }

    /** Safety net for routes whose client vanished without unsubscribing. */
    @Scheduled(fixedDelayString = "PT1M")
    public void removeExpired() {
        Instant now = clock.instant();
        routes.values().removeIf(entry -> isExpired(entry, now));
    }

    private boolean isExpired(Entry entry, Instant now) {
        Instant created = entry.route().createdAt();
        if (!now.isBefore(created.plus(ttl))) {
            return true;
        }
        return entry.subscriber() == null && !now.isBefore(created.plus(UNSUBSCRIBED_TTL));
    }

    private record Entry(ActiveRoute route, Subscriber subscriber) {
    }

    private record Subscriber(String sessionId, String subscriptionId) {
    }
}
