package com.nexus.auth;

import com.nexus.user.Role;
import java.security.Principal;

/** The signed-in user taken from a valid session token: only ID and role (API.md §3.1). */
public record AuthenticatedUser(long id, Role role) implements Principal {

    /** The user ID, so rate limits and logs key by ID and never by email. */
    @Override
    public String getName() {
        return Long.toString(id);
    }
}
