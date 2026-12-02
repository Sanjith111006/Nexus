package com.nexus.navigation;

import com.nexus.routing.model.NavigationPreferences;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

/**
 * A calculated route kept in memory so it can be recalculated when one of its edges closes
 * (ARCHITECTURE §5.4 step 4). Holds the original inputs, never the user's position.
 */
public record ActiveRoute(
        UUID routeId,
        long buildingId,
        long sourceNodeId,
        long destinationNodeId,
        Long destinationLocationId,
        Algorithm algorithm,
        NavigationPreferences preferences,
        Set<Long> edgeIds,
        Long userId,
        Instant createdAt) {

    public ActiveRoute {
        edgeIds = Set.copyOf(edgeIds);
    }
}
