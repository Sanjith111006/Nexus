package com.nexus.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nexus.common.config.NexusProperties;
import com.nexus.common.error.DomainException;
import com.nexus.common.ratelimit.FixedWindowRateLimiter;
import com.nexus.common.web.ClientIpResolver;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.realtime.Topics;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CommonHelpersTest {

    @Test
    void listQuerySortsAndPages() {
        ListQuery query = ListQuery.of(2, 1, "-name", List.of("name"), "name");
        ListResponse<String> page = query.page(List.of("a", "c", "b", "d"),
                Map.of("name", Comparator.<String>naturalOrder()));
        assertThat(page.items()).containsExactly("c", "b");
        assertThat(page.total()).isEqualTo(4);
    }

    @Test
    void listQueryRejectsBadParameters() {
        assertThatThrownBy(() -> ListQuery.of(0, null, null, List.of("name"), "name")).isInstanceOf(DomainException.class);
        assertThatThrownBy(() -> ListQuery.of(501, null, null, List.of("name"), "name")).isInstanceOf(DomainException.class);
        assertThatThrownBy(() -> ListQuery.of(null, -1, null, List.of("name"), "name")).isInstanceOf(DomainException.class);
        assertThatThrownBy(() -> ListQuery.of(null, null, "email", List.of("name"), "name"))
                .isInstanceOf(DomainException.class);
    }

    @Test
    void clientIpIgnoresClientSuppliedForwardedValues() {
        ClientIpResolver twoHops = resolver(2);
        assertThat(twoHops.resolve("10.0.0.2", "203.0.113.7, 76.76.21.1")).isEqualTo("203.0.113.7");
        assertThat(twoHops.resolve("10.0.0.2", "6.6.6.6, 203.0.113.7, 76.76.21.1")).isEqualTo("203.0.113.7");
        assertThat(resolver(0).resolve("10.0.0.2", "6.6.6.6")).isEqualTo("10.0.0.2");
    }

    @Test
    void fixedWindowLimitsAndResets() {
        Instant start = Instant.parse("2026-12-01T10:00:00Z");
        Clock[] clock = {Clock.fixed(start, ZoneOffset.UTC)};
        FixedWindowRateLimiter limiter = new FixedWindowRateLimiter(2, Duration.ofMinutes(1), new Clock() {
            public Instant instant() {
                return clock[0].instant();
            }

            public java.time.ZoneId getZone() {
                return ZoneOffset.UTC;
            }

            public Clock withZone(java.time.ZoneId zone) {
                return this;
            }
        });
        assertThat(limiter.tryAcquire("ip").allowed()).isTrue();
        assertThat(limiter.tryAcquire("ip").remaining()).isZero();
        assertThat(limiter.tryAcquire("ip").allowed()).isFalse();
        assertThat(limiter.tryAcquire("other").allowed()).isTrue();
        clock[0] = Clock.fixed(start.plusSeconds(60), ZoneOffset.UTC);
        assertThat(limiter.tryAcquire("ip").allowed()).isTrue();
    }

    @Test
    void topicsAllowOnlyTheTwoDocumentedPatterns() {
        UUID routeId = UUID.randomUUID();
        assertThat(Topics.isAllowed(Topics.buildingStatus(1))).isTrue();
        assertThat(Topics.isAllowed(Topics.route(routeId))).isTrue();
        assertThat(Topics.routeId(Topics.route(routeId))).contains(routeId);
        assertThat(Topics.isAllowed("/topic/routes/not-a-uuid")).isFalse();
        assertThat(Topics.isAllowed("/topic/admin")).isFalse();
        assertThat(Topics.isAllowed("/app/anything")).isFalse();
    }

    private static ClientIpResolver resolver(int hops) {
        return new ClientIpResolver(new NexusProperties(null,
                new NexusProperties.SecurityProperties("secret", null, false, List.of("http://localhost"), hops),
                null, null, null, null));
    }
}
