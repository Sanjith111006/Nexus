package com.nexus.navigation.dto;

import jakarta.validation.constraints.NotNull;

/** API.md N3 request: as N2 without {@code algorithm}. */
public record CompareRequest(
        @NotNull Long buildingId,
        @NotNull Long sourceNodeId,
        @NotNull Long destinationNodeId,
        PreferencesRequest preferences) {
}
