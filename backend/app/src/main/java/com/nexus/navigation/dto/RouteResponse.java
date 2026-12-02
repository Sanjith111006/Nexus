package com.nexus.navigation.dto;

import com.nexus.routing.model.NoRouteReason;
import com.nexus.routing.model.RouteStatus;
import java.util.List;
import java.util.UUID;

/** API.md N2 response — always this shape, for {@code FOUND} and {@code NO_ROUTE}. */
public record RouteResponse(
        RouteStatus status,
        NoRouteReason reason,
        boolean alreadyAtDestination,
        UUID routeId,
        String algorithm,
        PreferencesResponse preferences,
        List<Long> nodeIds,
        List<Long> edgeIds,
        List<Long> floorIds,
        int floorChanges,
        double distanceMeters,
        int estimatedTimeSeconds,
        List<InstructionResponse> instructions,
        List<Long> blockedEdgeIds) {

    public RouteResponse {
        nodeIds = List.copyOf(nodeIds);
        edgeIds = List.copyOf(edgeIds);
        floorIds = List.copyOf(floorIds);
        instructions = List.copyOf(instructions);
        blockedEdgeIds = List.copyOf(blockedEdgeIds);
    }
}
