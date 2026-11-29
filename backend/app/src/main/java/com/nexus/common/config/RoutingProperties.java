package com.nexus.common.config;

import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Routing values supplied by application configuration. These values remain at
 * the application boundary; the pure routing engine will receive its own
 * immutable configuration object when it is integrated.
 */
@Validated
@ConfigurationProperties(prefix = "nexus.routing")
public record RoutingProperties(
        @DecimalMin(value = "0.0", inclusive = false) BigDecimal walkingSpeedMetersPerSecond,
        @DecimalMin(value = "0.0", inclusive = false) BigDecimal elevatorPenaltySeconds,
        @DecimalMin(value = "0.0", inclusive = false) BigDecimal stairsPenaltySeconds,
        @DecimalMin(value = "0.0", inclusive = false) BigDecimal preferElevatorStairPenaltyMeters) {}
