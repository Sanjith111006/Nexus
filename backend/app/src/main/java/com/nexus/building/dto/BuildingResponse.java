package com.nexus.building.dto;

import com.nexus.building.Building;

/** API.md §6.0 Building. */
public record BuildingResponse(long id, String name, String description, String address) {

    public static BuildingResponse from(Building building) {
        return new BuildingResponse(building.getId(), building.getName(), building.getDescription(), building.getAddress());
    }
}
