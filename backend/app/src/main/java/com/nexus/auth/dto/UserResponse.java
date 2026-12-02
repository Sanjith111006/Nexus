package com.nexus.auth.dto;

import com.nexus.user.Role;
import com.nexus.user.User;

/** API.md §6.0 User — returned only to the user themselves. */
public record UserResponse(long id, String name, String email, Role role) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
