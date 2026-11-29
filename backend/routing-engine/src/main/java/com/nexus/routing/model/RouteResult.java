package com.nexus.routing.model;

import java.util.List;
import java.util.Optional;

/** Immutable result of a routing search. No-route remains a successful engine result. */
public record RouteResult(
        RouteStatus status,
        Optional<NoRouteReason> noRouteReason,
        List<Long> nodeIds,
        List<Long> edgeIds,
        double totalDistanceMeters,
        int exploredNodeCount,
        Optional<SearchTrace> searchTrace) {

    public RouteResult {
        if (status == null || noRouteReason == null || searchTrace == null) {
            throw new IllegalArgumentException("result fields are required");
        }
        nodeIds = List.copyOf(nodeIds);
        edgeIds = List.copyOf(edgeIds);
        if (!Double.isFinite(totalDistanceMeters) || totalDistanceMeters < 0 || exploredNodeCount < 0) {
            throw new IllegalArgumentException("route metrics must be non-negative and finite");
        }
        if (status == RouteStatus.FOUND && noRouteReason.isPresent()) {
            throw new IllegalArgumentException("a found route cannot have a no-route reason");
        }
        if (status == RouteStatus.NO_ROUTE && noRouteReason.isEmpty()) {
            throw new IllegalArgumentException("a no-route result requires a reason");
        }
    }

    public static RouteResult found(List<Long> nodeIds, List<Long> edgeIds, double distanceMeters,
            int exploredNodeCount, Optional<SearchTrace> trace) {
        return new RouteResult(RouteStatus.FOUND, Optional.empty(), nodeIds, edgeIds, distanceMeters,
                exploredNodeCount, trace);
    }

    public static RouteResult noRoute(NoRouteReason reason, int exploredNodeCount, Optional<SearchTrace> trace) {
        return new RouteResult(RouteStatus.NO_ROUTE, Optional.of(reason), List.of(), List.of(), 0,
                exploredNodeCount, trace);
    }
}
