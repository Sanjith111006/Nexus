package com.nexus.building.dto;

import com.nexus.building.Building;
import java.time.Instant;

/** API.md §6.0 admin variant of Building. */
public record AdminBuildingResponse(
        long id, String name, String description, String address, long version, Instant createdAt, Instant updatedAt) {

    public static AdminBuildingResponse from(Building building) {
        return new AdminBuildingResponse(building.getId(), building.getName(), building.getDescription(),
                building.getAddress(), building.getVersion(), building.getCreatedAt(), building.getUpdatedAt());
    }
}
