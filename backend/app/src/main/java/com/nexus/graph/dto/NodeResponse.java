package com.nexus.graph.dto;

import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeType;
import java.math.BigDecimal;

/** API.md §6.0 Node. */
public record NodeResponse(
        long id, long floorId, String code, String name, NodeType type, BigDecimal x, BigDecimal y, boolean selectable) {

    public static NodeResponse from(NavigationNode node) {
        return new NodeResponse(node.getId(), node.getFloorId(), node.getCode(), node.getName(), node.getType(),
                node.getX(), node.getY(), node.isSelectable());
    }
}
