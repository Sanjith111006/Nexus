package com.nexus.building.dto;

import com.nexus.building.Location;
import com.nexus.building.LocationType;

/** API.md §6.0 Location. */
public record LocationResponse(
        long id,
        long floorId,
        long nodeId,
        String name,
        String roomCode,
        LocationType type,
        String description,
        RectResponse rect) {

    public static LocationResponse from(Location location) {
        return new LocationResponse(location.getId(), location.getFloorId(), location.getNodeId(), location.getName(),
                location.getRoomCode(), location.getType(), location.getDescription(), RectResponse.from(location));
    }
}
