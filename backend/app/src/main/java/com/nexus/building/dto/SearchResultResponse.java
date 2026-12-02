package com.nexus.building.dto;

import com.nexus.building.Floor;
import com.nexus.building.Location;
import com.nexus.building.LocationType;

/** API.md P3 SearchResult. */
public record SearchResultResponse(
        long id,
        String name,
        String roomCode,
        LocationType type,
        long nodeId,
        long floorId,
        String floorShortLabel,
        String floorName) {

    public static SearchResultResponse from(Location location, Floor floor) {
        return new SearchResultResponse(location.getId(), location.getName(), location.getRoomCode(), location.getType(),
                location.getNodeId(), location.getFloorId(), floor.getShortLabel(), floor.getName());
    }
}
