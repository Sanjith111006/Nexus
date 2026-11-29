package com.nexus.routing;

import com.nexus.routing.model.Edge;
import com.nexus.routing.model.EdgeType;
import com.nexus.routing.model.NavigationPreferences;

/** Edge cost policy. The stair penalty retains A* heuristic admissibility. */
public final class CostModel {
    public static final double PREFER_ELEVATOR_STAIR_PENALTY_METERS = 15.0;

    public double cost(Edge edge, NavigationPreferences preferences) {
        return edge.distanceMeters()
                + (preferences.preferElevator() && edge.type() == EdgeType.STAIRS
                        ? PREFER_ELEVATOR_STAIR_PENALTY_METERS : 0);
    }
}
