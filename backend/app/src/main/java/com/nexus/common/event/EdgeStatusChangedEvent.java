package com.nexus.common.event;

/**
 * Published inside a closure transaction (C1–C3). After commit it becomes an
 * {@code EDGE_STATUS_CHANGED} message and, when {@code closesEdge} is true, triggers rerouting of
 * affected active routes (ARCHITECTURE §6.3).
 */
public record EdgeStatusChangedEvent(
        long buildingId,
        long edgeId,
        String edgeLabel,
        boolean blocked,
        boolean available,
        String blockedReason,
        boolean closesEdge) {
}
