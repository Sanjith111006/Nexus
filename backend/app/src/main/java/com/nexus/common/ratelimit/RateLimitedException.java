package com.nexus.common.ratelimit;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;

/** {@code 429 RATE_LIMITED}; the handler adds {@code Retry-After}. */
public class RateLimitedException extends DomainException {

    private final long retryAfterSeconds;

    public RateLimitedException(String detail, long retryAfterSeconds) {
        super(ErrorCode.RATE_LIMITED, detail);
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public long retryAfterSeconds() {
        return retryAfterSeconds;
    }
}
