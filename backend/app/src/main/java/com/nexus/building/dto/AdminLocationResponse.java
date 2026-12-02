package com.nexus.building.dto;

import com.nexus.building.Location;
import com.nexus.building.LocationType;
import java.time.Instant;

/** API.md §6.0 admin variant of Location. */
public record AdminLocationResponse(
        long id,
        long floorId,
        long nodeId,
        String name,
        String roomCode,
        LocationType type,
        String description,
        RectResponse rect,
        long version,
        Instant createdAt,
        Instant updatedAt) {

    public static AdminLocationResponse from(Location location) {
        return new AdminLocationResponse(location.getId(), location.getFloorId(), location.getNodeId(),
                location.getName(), location.getRoomCode(), location.getType(), location.getDescription(),
                RectResponse.from(location), location.getVersion(), location.getCreatedAt(), location.getUpdatedAt());
    }
}
