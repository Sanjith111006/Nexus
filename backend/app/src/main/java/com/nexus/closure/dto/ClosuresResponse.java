package com.nexus.closure.dto;

import com.nexus.graph.dto.AdminEdgeResponse;
import com.nexus.user.ActorRef;
import java.time.Instant;
import java.util.List;

/** C4: current blocked edges and unavailable elevators of a building. */
public record ClosuresResponse(List<BlockedEdge> blockedEdges, List<AdminEdgeResponse> unavailableElevators) {

    public ClosuresResponse {
        blockedEdges = List.copyOf(blockedEdges);
        unavailableElevators = List.copyOf(unavailableElevators);
    }

    public record BlockedEdge(AdminEdgeResponse edge, String reason, Instant blockedAt, ActorRef blockedBy) {
    }
}
