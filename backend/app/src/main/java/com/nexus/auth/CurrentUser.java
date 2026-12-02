package com.nexus.auth;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import java.util.Optional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** Access to the user of the current request, for services that record who acted. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static Optional<AuthenticatedUser> get() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
            return Optional.of(user);
        }
        return Optional.empty();
    }

    public static Optional<Long> id() {
        return get().map(AuthenticatedUser::id);
    }

    /** @throws DomainException {@code 401 UNAUTHENTICATED} for guests */
    public static AuthenticatedUser require() {
        return get().orElseThrow(() -> new DomainException(ErrorCode.UNAUTHENTICATED, "Authentication is required."));
    }
}
