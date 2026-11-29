package com.nexus.routing;

import com.nexus.routing.model.Edge;
import com.nexus.routing.model.EdgeType;
import com.nexus.routing.model.Graph;
import com.nexus.routing.model.Node;
import java.util.ArrayList;
import java.util.List;

/** Compact fixture builder for routing-engine unit tests. */
final class TestGraphBuilder {
    private final List<Node> nodes = new ArrayList<>();
    private final List<Edge> edges = new ArrayList<>();

    TestGraphBuilder node(long id, double x, double y, double elevationMeters) {
        nodes.add(new Node(id, x, y, elevationMeters));
        return this;
    }

    TestGraphBuilder edge(long id, long source, long target, EdgeType type, double distance) {
        return edge(id, source, target, type, distance, true, type != EdgeType.STAIRS, false, true);
    }

    TestGraphBuilder edge(long id, long source, long target, EdgeType type, double distance,
            boolean bidirectional, boolean accessible, boolean blocked, boolean available) {
        edges.add(new Edge(id, source, target, type, distance, bidirectional, accessible, blocked, available));
        return this;
    }

    Graph build() {
        return new Graph(nodes, edges);
    }
}
