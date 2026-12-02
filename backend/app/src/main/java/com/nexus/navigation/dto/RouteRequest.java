package com.nexus.navigation.dto;

import com.nexus.navigation.Algorithm;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/** API.md N2 request. */
public record RouteRequest(
        @NotNull Long buildingId,
        @NotNull Long sourceNodeId,
        @NotNull Long destinationNodeId,
        Long destinationLocationId,
        Algorithm algorithm,
        PreferencesRequest preferences,
        UUID previousRouteId) {
}
