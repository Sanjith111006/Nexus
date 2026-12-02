package com.nexus.graph.dto;

import com.nexus.graph.NavigationEdge;
import com.nexus.routing.model.EdgeType;
import java.math.BigDecimal;

/** API.md §6.0 Edge, with live {@code blocked}, {@code blockedReason} and {@code available}. */
public record EdgeResponse(
        long id,
        long sourceNodeId,
        long targetNodeId,
        EdgeType type,
        String label,
        BigDecimal distanceMeters,
        boolean bidirectional,
        boolean accessible,
        boolean available,
        boolean blocked,
        String blockedReason) {

    /** @param blockedReason the active obstacle's reason; ignored unless the edge is blocked */
    public static EdgeResponse from(NavigationEdge edge, String blockedReason) {
        return new EdgeResponse(edge.getId(), edge.getSourceNodeId(), edge.getTargetNodeId(), edge.getType(),
                edge.getLabel(), edge.getDistanceMeters(), edge.isBidirectional(), edge.isAccessible(),
                edge.isAvailable(), edge.isBlocked(), edge.isBlocked() ? blockedReason : null);
    }
}
