package com.nexus.auth.dto;

import com.nexus.common.text.Text;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** A2. */
public record LoginRequest(@NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 128) String password) {

    public LoginRequest {
        email = Text.trim(email);
    }
}
