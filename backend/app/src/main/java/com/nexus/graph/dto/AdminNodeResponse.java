package com.nexus.graph.dto;

import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeType;
import java.math.BigDecimal;
import java.time.Instant;

/** API.md §6.0 admin variant of Node. */
public record AdminNodeResponse(
        long id,
        long floorId,
        String code,
        String name,
        NodeType type,
        BigDecimal x,
        BigDecimal y,
        boolean selectable,
        long version,
        Instant createdAt,
        Instant updatedAt) {

    public static AdminNodeResponse from(NavigationNode node) {
        return new AdminNodeResponse(node.getId(), node.getFloorId(), node.getCode(), node.getName(), node.getType(),
                node.getX(), node.getY(), node.isSelectable(), node.getVersion(), node.getCreatedAt(),
                node.getUpdatedAt());
    }
}
