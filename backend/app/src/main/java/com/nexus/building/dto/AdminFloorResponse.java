package com.nexus.building.dto;

import com.nexus.building.Floor;
import java.math.BigDecimal;
import java.time.Instant;

/** API.md §6.0 admin variant of Floor. */
public record AdminFloorResponse(
        long id,
        long buildingId,
        int level,
        String name,
        String shortLabel,
        BigDecimal elevationMeters,
        BigDecimal widthMeters,
        BigDecimal depthMeters,
        long version,
        Instant createdAt,
        Instant updatedAt) {

    public static AdminFloorResponse from(Floor floor) {
        return new AdminFloorResponse(floor.getId(), floor.getBuildingId(), floor.getLevel(), floor.getName(),
                floor.getShortLabel(), floor.getElevationMeters(), floor.getWidthMeters(), floor.getDepthMeters(),
                floor.getVersion(), floor.getCreatedAt(), floor.getUpdatedAt());
    }
}
