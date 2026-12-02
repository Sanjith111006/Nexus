package com.nexus.building.dto;

import com.nexus.building.Floor;
import java.math.BigDecimal;

/** API.md §6.0 Floor. */
public record FloorResponse(
        long id,
        long buildingId,
        int level,
        String name,
        String shortLabel,
        BigDecimal elevationMeters,
        BigDecimal widthMeters,
        BigDecimal depthMeters) {

    public static FloorResponse from(Floor floor) {
        return new FloorResponse(floor.getId(), floor.getBuildingId(), floor.getLevel(), floor.getName(),
                floor.getShortLabel(), floor.getElevationMeters(), floor.getWidthMeters(), floor.getDepthMeters());
    }
}
