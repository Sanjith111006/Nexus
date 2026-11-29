package com.nexus.routing;

import com.nexus.routing.model.Edge;
import com.nexus.routing.model.EdgeType;
import com.nexus.routing.model.NavigationPreferences;

/** Applies hard route constraints before an edge is considered by a search. */
public final class EdgeFilter {
    public boolean allows(Edge edge, NavigationPreferences preferences) {
        if (edge.blocked() || (edge.type() == EdgeType.ELEVATOR && !edge.available())) {
            return false;
        }
        if (preferences.avoidsStairs() && edge.type() == EdgeType.STAIRS) {
            return false;
        }
        return !preferences.wheelchairAccessible() || edge.accessible();
    }

    boolean allowsWithoutAccessibilityConstraints(Edge edge) {
        return !edge.blocked() && (edge.type() != EdgeType.ELEVATOR || edge.available());
    }
}
