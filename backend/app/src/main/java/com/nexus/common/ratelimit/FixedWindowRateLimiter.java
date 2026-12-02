package com.nexus.common.ratelimit;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory fixed-window counter per key (API.md §9: single backend instance, counters reset on
 * restart). Thread-safe.
 */
public final class FixedWindowRateLimiter {

    private static final int CLEANUP_THRESHOLD = 10_000;

    private final int limit;
    private final Duration window;
    private final Clock clock;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public FixedWindowRateLimiter(int limit, Duration window, Clock clock) {
        this.limit = limit;
        this.window = window;
        this.clock = clock;
    }

    /** Counts one request for {@code key} and returns whether it is allowed. */
    public RateLimitDecision tryAcquire(String key) {
        Instant now = clock.instant();
        Window current = windows.compute(key, (ignored, existing) -> {
            Window active = existing == null || !now.isBefore(existing.resetAt())
                    ? new Window(0, now.plus(window))
                    : existing;
            return new Window(active.count() + 1, active.resetAt());
        });
        cleanUpIfLarge(now);
        return decision(current, now);
    }

    /** Returns the current state for {@code key} without counting a request. */
    public RateLimitDecision peek(String key) {
        Instant now = clock.instant();
        Window current = windows.get(key);
        if (current == null || !now.isBefore(current.resetAt())) {
            return new RateLimitDecision(true, limit, limit, window.toSeconds());
        }
        return new RateLimitDecision(current.count() < limit, limit, Math.max(0, limit - current.count()),
                secondsUntil(current.resetAt(), now));
    }

    /** Forgets {@code key}, e.g. after a successful login. */
    public void reset(String key) {
        windows.remove(key);
    }

    public int limit() {
        return limit;
    }

    private RateLimitDecision decision(Window current, Instant now) {
        return new RateLimitDecision(current.count() <= limit, limit, Math.max(0, limit - current.count()),
                secondsUntil(current.resetAt(), now));
    }

    private static long secondsUntil(Instant resetAt, Instant now) {
        return Math.max(1, Duration.between(now, resetAt).toMillis() / 1000 + 1);
    }

    private void cleanUpIfLarge(Instant now) {
        if (windows.size() > CLEANUP_THRESHOLD) {
            windows.entrySet().removeIf(entry -> !now.isBefore(entry.getValue().resetAt()));
        }
    }

    private record Window(int count, Instant resetAt) {
    }
}
