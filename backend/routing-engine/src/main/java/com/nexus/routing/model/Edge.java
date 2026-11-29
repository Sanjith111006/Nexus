package com.nexus.routing.model;

/** Immutable connection. A bidirectional edge can be traversed in both endpoint directions. */
public record Edge(
        long id,
        long sourceNodeId,
        long targetNodeId,
        EdgeType type,
        double distanceMeters,
        boolean bidirectional,
        boolean accessible,
        boolean blocked,
        boolean available) {

    public Edge {
        if (type == null) {
            throw new IllegalArgumentException("type is required");
        }
        if (!Double.isFinite(distanceMeters) || distanceMeters < 0) {
            throw new IllegalArgumentException("distanceMeters must be finite and non-negative");
        }
    }
}
