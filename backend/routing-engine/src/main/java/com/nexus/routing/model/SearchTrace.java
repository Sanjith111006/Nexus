package com.nexus.routing.model;

import java.util.List;

/** The deterministic order in which an algorithm finalised nodes. */
public record SearchTrace(List<Long> exploredNodeIds) {
    public SearchTrace {
        exploredNodeIds = List.copyOf(exploredNodeIds);
    }
}
