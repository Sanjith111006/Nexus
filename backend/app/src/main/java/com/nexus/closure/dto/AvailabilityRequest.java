package com.nexus.closure.dto;

import jakarta.validation.constraints.NotNull;

/** C3 request. */
public record AvailabilityRequest(@NotNull Boolean available) {
}
