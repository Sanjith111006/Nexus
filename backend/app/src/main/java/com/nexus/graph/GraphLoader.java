package com.nexus.graph;

import com.nexus.routing.model.Edge;
import com.nexus.routing.model.Graph;
import com.nexus.routing.model.Node;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds the immutable routing-engine {@link Graph} for one building per request from two
 * queries (ARCHITECTURE §5.3, PRD D12 a). This is the only place {@code BigDecimal} metres are
 * converted to the engine's {@code double}s.
 */
@Service
public class GraphLoader {

    private final NodeRepository nodeRepository;
    private final EdgeRepository edgeRepository;

    public GraphLoader(NodeRepository nodeRepository, EdgeRepository edgeRepository) {
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
    }

    @Transactional(readOnly = true)
    public Graph load(long buildingId) {
        List<Node> nodes = nodeRepository.findPositionsByBuildingId(buildingId).stream()
                .map(position -> new Node(position.getId(), position.getX().doubleValue(),
                        position.getY().doubleValue(), position.getElevation().doubleValue()))
                .toList();
        List<Edge> edges = edgeRepository.findByBuildingId(buildingId).stream()
                .map(GraphLoader::toEngineEdge)
                .toList();
        return new Graph(nodes, edges);
    }

    static Edge toEngineEdge(NavigationEdge edge) {
        return new Edge(edge.getId(), edge.getSourceNodeId(), edge.getTargetNodeId(), edge.getType(),
                edge.getDistanceMeters().doubleValue(), edge.isBidirectional(), edge.isAccessible(), edge.isBlocked(),
                edge.isAvailable());
    }
}
