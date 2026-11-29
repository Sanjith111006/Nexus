package com.nexus.routing;

import com.nexus.routing.model.Graph;
import com.nexus.routing.model.NavigationPreferences;
import com.nexus.routing.model.RouteResult;

/** Stateless routing-engine contract consumed by the navigation service. */
public interface PathfindingAlgorithm {
    RouteResult findRoute(Graph graph, long sourceNodeId, long destinationNodeId,
            NavigationPreferences preferences, boolean recordSearchTrace);
}
