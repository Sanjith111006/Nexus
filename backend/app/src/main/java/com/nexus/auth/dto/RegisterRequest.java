package com.nexus.auth.dto;

import com.nexus.common.text.Text;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** A1. Role is never accepted: an unknown {@code role} field is rejected with 400 (AP1). */
public record RegisterRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Size(min = 3, max = 254) @Email String email,
        @NotBlank @Size(min = 8, max = 128) String password) {

    public RegisterRequest {
        name = Text.trim(name);
        email = Text.trim(email);
    }
}
