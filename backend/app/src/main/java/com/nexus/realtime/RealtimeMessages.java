package com.nexus.realtime;

import java.time.Instant;

/**
 * STOMP payloads from API.md §7.3 (IC5). Mirrored by hand in
 * {@code frontend/src/lib/realtime/types.ts}; change only together with API.md §7.
 */
public final class RealtimeMessages {

    private RealtimeMessages() {
    }

    /** {@code /topic/buildings/{id}/status} after C1, C2 or C3. */
    public record EdgeStatusChanged(
            String type, Instant sentAt, long edgeId, boolean blocked, boolean available, String blockedReason) {

        public EdgeStatusChanged(Instant sentAt, long edgeId, boolean blocked, boolean available, String blockedReason) {
            this("EDGE_STATUS_CHANGED", sentAt, edgeId, blocked, available, blockedReason);
        }
    }

    /** {@code /topic/buildings/{id}/status} after any admin data write; clients re-fetch the map. */
    public record GraphChanged(String type, Instant sentAt) {

        public GraphChanged(Instant sentAt) {
            this("GRAPH_CHANGED", sentAt);
        }
    }

    /** {@code /topic/routes/{routeId}}: a new route (with a new routeId) replaces the closed one. */
    public record Rerouted(String type, Instant sentAt, Object route, long causeEdgeId, String causeLabel) {

        public Rerouted(Instant sentAt, Object route, long causeEdgeId, String causeLabel) {
            this("REROUTED", sentAt, route, causeEdgeId, causeLabel);
        }
    }

    /**
     * {@code /topic/routes/{routeId}}: no alternative, or recalculation failed. Reason is
     * {@code UNREACHABLE}, {@code NO_ACCESSIBLE_ROUTE} or {@code RECALCULATION_FAILED}.
     */
    public record NoRoute(String type, Instant sentAt, String reason, long causeEdgeId, String causeLabel) {

        public NoRoute(Instant sentAt, String reason, long causeEdgeId, String causeLabel) {
            this("NO_ROUTE", sentAt, reason, causeEdgeId, causeLabel);
        }
    }
}
