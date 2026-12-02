package com.nexus.building.dto;

import com.nexus.building.Location;
import java.math.BigDecimal;

/** A location's room rectangle on the plan, in metres: top-left corner and size. */
public record RectResponse(BigDecimal x, BigDecimal y, BigDecimal width, BigDecimal depth) {

    public static RectResponse from(Location location) {
        return new RectResponse(location.getRectX(), location.getRectY(), location.getRectWidth(), location.getRectDepth());
    }
}
