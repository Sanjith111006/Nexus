package com.nexus.building.dto;

import com.nexus.graph.dto.EdgeResponse;
import com.nexus.graph.dto.NodeResponse;
import java.time.Instant;
import java.util.List;

/** API.md P2: everything needed to draw and navigate a building. */
public record BuildingMapResponse(
        BuildingResponse building,
        List<FloorResponse> floors,
        List<NodeResponse> nodes,
        List<EdgeResponse> edges,
        List<LocationResponse> locations,
        Instant generatedAt) {

    public BuildingMapResponse {
        floors = List.copyOf(floors);
        nodes = List.copyOf(nodes);
        edges = List.copyOf(edges);
        locations = List.copyOf(locations);
    }
}
