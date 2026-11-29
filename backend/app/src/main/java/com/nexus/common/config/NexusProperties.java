package com.nexus.common.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Typed configuration for all NEXUS-owned environment variables. */
@Validated
@ConfigurationProperties(prefix = "nexus")
public record NexusProperties(
        @Valid DatabaseProperties database,
        @Valid SecurityProperties security,
        BootstrapProperties bootstrap,
        SeedProperties seed,
        ApiDocsProperties apiDocs,
        Duration activeRouteTtl) {

    public record DatabaseProperties(
            @NotBlank String url,
            @NotBlank String username,
            @NotBlank String password,
            String migrationUsername,
            String migrationPassword) {}

    public record SecurityProperties(
            @NotBlank String jwtSecret,
            Duration jwtTtl,
            boolean cookieSecure,
            @NotEmpty List<@NotBlank String> allowedOrigins,
            @Min(0) int trustedProxyHops) {}

    public record BootstrapProperties(
            String adminEmail, String adminPassword, String demoUserEmail, String demoUserPassword) {}

    public record SeedProperties(boolean sampleData) {}

    public record ApiDocsProperties(boolean enabled) {}
}
