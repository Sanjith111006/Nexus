package com.nexus.routing.model;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Immutable graph with directed adjacency derived from each edge's direction. */
public final class Graph {
    private final Map<Long, Node> nodesById;
    private final List<Edge> edges;
    private final Map<Long, List<Connection>> connectionsByNodeId;

    public Graph(Collection<Node> nodes, Collection<Edge> edges) {
        Objects.requireNonNull(nodes, "nodes");
        Objects.requireNonNull(edges, "edges");
        Map<Long, Node> copiedNodes = new HashMap<>();
        for (Node node : nodes) {
            if (copiedNodes.putIfAbsent(node.id(), node) != null) {
                throw new IllegalArgumentException("duplicate node id: " + node.id());
            }
        }
        Map<Long, List<Connection>> adjacency = new HashMap<>();
        for (long nodeId : copiedNodes.keySet()) {
            adjacency.put(nodeId, new ArrayList<>());
        }
        List<Edge> copiedEdges = List.copyOf(edges);
        for (Edge edge : copiedEdges) {
            if (!copiedNodes.containsKey(edge.sourceNodeId()) || !copiedNodes.containsKey(edge.targetNodeId())) {
                throw new IllegalArgumentException("edge endpoints must exist in the graph: " + edge.id());
            }
            adjacency.get(edge.sourceNodeId()).add(new Connection(edge, edge.targetNodeId()));
            if (edge.bidirectional()) {
                adjacency.get(edge.targetNodeId()).add(new Connection(edge, edge.sourceNodeId()));
            }
        }
        this.nodesById = Map.copyOf(copiedNodes);
        this.edges = copiedEdges;
        this.connectionsByNodeId = adjacency.entrySet().stream()
                .collect(java.util.stream.Collectors.toUnmodifiableMap(Map.Entry::getKey, entry -> List.copyOf(entry.getValue())));
    }

    public Node node(long nodeId) {
        return nodesById.get(nodeId);
    }

    public boolean containsNode(long nodeId) {
        return nodesById.containsKey(nodeId);
    }

    public List<Edge> edges() {
        return edges;
    }

    public List<Connection> connectionsFrom(long nodeId) {
        return connectionsByNodeId.getOrDefault(nodeId, List.of());
    }

    public record Connection(Edge edge, long targetNodeId) {
    }
}
