package com.nexus.graph.dto;

import com.nexus.graph.NavigationEdge;
import com.nexus.routing.model.EdgeType;
import java.math.BigDecimal;
import java.time.Instant;

/** API.md §6.0 admin variant of Edge (adds {@code buildingId} and the admin metadata). */
public record AdminEdgeResponse(
        long id,
        long buildingId,
        long sourceNodeId,
        long targetNodeId,
        EdgeType type,
        String label,
        BigDecimal distanceMeters,
        boolean bidirectional,
        boolean accessible,
        boolean available,
        boolean blocked,
        String blockedReason,
        long version,
        Instant createdAt,
        Instant updatedAt) {

    public static AdminEdgeResponse from(NavigationEdge edge, String blockedReason) {
        return new AdminEdgeResponse(edge.getId(), edge.getBuildingId(), edge.getSourceNodeId(),
                edge.getTargetNodeId(), edge.getType(), edge.getLabel(), edge.getDistanceMeters(),
                edge.isBidirectional(), edge.isAccessible(), edge.isAvailable(), edge.isBlocked(),
                edge.isBlocked() ? blockedReason : null, edge.getVersion(), edge.getCreatedAt(), edge.getUpdatedAt());
    }
}
