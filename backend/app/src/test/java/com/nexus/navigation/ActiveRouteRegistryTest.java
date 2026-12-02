package com.nexus.navigation;

import static org.assertj.core.api.Assertions.assertThat;

import com.nexus.common.config.NexusProperties;
import com.nexus.routing.model.NavigationPreferences;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class ActiveRouteRegistryTest {

    private final MutableClock clock = new MutableClock();
    private final ActiveRouteRegistry registry = new ActiveRouteRegistry(clock,
            new NexusProperties(null, null, null, null, null, Duration.ofHours(2)));

    @Test
    void findsRoutesByEdge() {
        ActiveRoute first = register(List.of(1L, 2L));
        register(List.of(3L));
        assertThat(registry.findUsingEdge(2)).containsExactly(first);
        assertThat(registry.countUsingEdge(9)).isZero();
    }

    @Test
    void unsubscribedRouteExpiresAfterTwoMinutes() {
        ActiveRoute route = register(List.of(1L));
        clock.advance(Duration.ofSeconds(119));
        registry.removeExpired();
        assertThat(registry.find(route.routeId())).isPresent();
        clock.advance(Duration.ofSeconds(1));
        registry.removeExpired();
        assertThat(registry.find(route.routeId())).isEmpty();
    }

    @Test
    void subscriptionKeepsRouteUntilTtl() {
        ActiveRoute route = register(List.of(1L));
        registry.subscribed(route.routeId(), "session", "sub-0");
        clock.advance(Duration.ofMinutes(119));
        registry.removeExpired();
        assertThat(registry.find(route.routeId())).isPresent();
        clock.advance(Duration.ofMinutes(1));
        registry.removeExpired();
        assertThat(registry.find(route.routeId())).isEmpty();
    }

    @Test
    void unsubscribeAndDisconnectRemoveRoutes() {
        ActiveRoute first = register(List.of(1L));
        ActiveRoute second = register(List.of(1L));
        registry.subscribed(first.routeId(), "session-a", "sub-0");
        registry.subscribed(second.routeId(), "session-b", "sub-0");

        registry.unsubscribed("session-a", "sub-0");
        assertThat(registry.find(first.routeId())).isEmpty();
        assertThat(registry.find(second.routeId())).isPresent();

        registry.disconnected("session-b");
        assertThat(registry.size()).isZero();
    }

    private ActiveRoute register(List<Long> edgeIds) {
        return registry.register(1, 10, 20, null, Algorithm.ASTAR, NavigationPreferences.defaults(), edgeIds, null);
    }

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-01T10:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public java.time.ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }
    }
}
