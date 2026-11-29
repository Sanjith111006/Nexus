package com.nexus.routing;

import com.nexus.routing.model.Node;

/** Straight-line 3D distance between nodes, used as the admissible A* heuristic. */
public final class EuclideanHeuristic {
    public double estimate(Node from, Node destination) {
        double xDifference = from.x() - destination.x();
        double yDifference = from.y() - destination.y();
        double elevationDifference = from.elevationMeters() - destination.elevationMeters();
        return Math.sqrt(xDifference * xDifference + yDifference * yDifference
                + elevationDifference * elevationDifference);
    }
}
