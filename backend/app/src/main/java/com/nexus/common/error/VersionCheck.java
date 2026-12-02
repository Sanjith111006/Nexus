package com.nexus.common.error;

/** API.md §2.4: a stale {@code version} on PUT changes nothing and returns {@code 409 VERSION_CONFLICT}. */
public final class VersionCheck {

    private VersionCheck() {
    }

    public static void require(long currentVersion, long requestedVersion) {
        if (currentVersion != requestedVersion) {
            throw new DomainException(ErrorCode.VERSION_CONFLICT,
                    "This item was changed by someone else. Reload and try again.");
        }
    }
}
