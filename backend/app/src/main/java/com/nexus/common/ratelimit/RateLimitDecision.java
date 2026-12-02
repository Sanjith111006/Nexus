package com.nexus.common.ratelimit;

import jakarta.servlet.http.HttpServletResponse;

/** Outcome of one rate-limit check, with the values for the API.md §9 response headers. */
public record RateLimitDecision(boolean allowed, int limit, int remaining, long resetSeconds) {

    public void writeHeaders(HttpServletResponse response) {
        response.setHeader("RateLimit-Limit", Integer.toString(limit));
        response.setHeader("RateLimit-Remaining", Integer.toString(remaining));
        response.setHeader("RateLimit-Reset", Long.toString(resetSeconds));
    }
}
