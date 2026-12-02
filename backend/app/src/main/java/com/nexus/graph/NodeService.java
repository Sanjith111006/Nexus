package com.nexus.graph;

import com.nexus.building.Floor;
import com.nexus.building.FloorService;
import com.nexus.building.LocationService;
import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.error.VersionCheck;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nodes: reads, and admin writes with the graph rules that involve nodes (G1–G4). */
@Service
public class NodeService {

    private final NodeRepository nodeRepository;
    private final EdgeRepository edgeRepository;
    private final FloorService floorService;
    private final LocationService locationService;
    private final Clock clock;

    public NodeService(
            NodeRepository nodeRepository,
            EdgeRepository edgeRepository,
            FloorService floorService,
            LocationService locationService,
            Clock clock) {
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
        this.floorService = floorService;
        this.locationService = locationService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<NavigationNode> findByBuilding(long buildingId) {
        return nodeRepository.findByBuildingId(buildingId);
    }

    @Transactional(readOnly = true)
    public List<NavigationNode> findByFloor(long floorId) {
        return nodeRepository.findByFloorId(floorId);
    }

    @Transactional(readOnly = true)
    public long countByFloor(long floorId) {
        return nodeRepository.countByFloorId(floorId);
    }

    @Transactional(readOnly = true)
    public Optional<NavigationNode> find(long id) {
        return nodeRepository.findById(id);
    }

    /** @throws DomainException {@code 404 NOT_FOUND} */
    @Transactional(readOnly = true)
    public NavigationNode get(long id) {
        return find(id).orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Node " + id + " does not exist."));
    }

    @Transactional(readOnly = true)
    public Map<Long, NavigationNode> findAllById(Collection<Long> ids) {
        return nodeRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(NavigationNode::getId, Function.identity()));
    }

    @Transactional
    public NavigationNode create(NavigationNode.NodeValues values) {
        Floor floor = requireFloor(values.floorId());
        validate(floor, values, null);
        return nodeRepository.saveAndFlush(new NavigationNode(floor.getBuildingId(), values, clock.instant()));
    }

    /**
     * G3: re-checks the edges of a moved or retyped node; offending edges are listed in
     * {@code details.edgeIds}.
     */
    @Transactional
    public NavigationNode update(NavigationNode node, long version, NavigationNode.NodeValues values) {
        VersionCheck.require(node.getVersion(), version);
        Floor floor = requireFloor(values.floorId());
        if (floor.getBuildingId().longValue() != node.getBuildingId()) {
            throw invalid("floorId", "A node cannot move to a floor in another building.");
        }
        validate(floor, values, node.getId());
        if (!floor.getId().equals(node.getFloorId()) && locationService.countByNode(node.getId()) > 0) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION,
                    "Locations use this node, so it cannot move to another floor.",
                    List.of(new FieldError("floorId", "Move or delete the node's locations first.")), Map.of());
        }
        GraphRules.NodeGeometry moved = new GraphRules.NodeGeometry(node.getId(), node.getBuildingId(), floor.getId(),
                values.type(), values.x().doubleValue(), values.y().doubleValue(),
                floor.getElevationMeters().doubleValue());
        List<Long> offending = new ArrayList<>();
        for (NavigationEdge edge : edgeRepository.findTouchingNode(node.getId())) {
            long otherId = edge.getSourceNodeId() == node.getId() ? edge.getTargetNodeId() : edge.getSourceNodeId();
            GraphRules.NodeGeometry other = geometry(get(otherId));
            boolean nodeIsSource = edge.getSourceNodeId() == node.getId();
            List<FieldError> errors = GraphRules.checkEdge(edge.getType(), nodeIsSource ? moved : other,
                    nodeIsSource ? other : moved, edge.getDistanceMeters(), edge.isAccessible());
            if (!errors.isEmpty()) {
                offending.add(edge.getId());
            }
        }
        if (!offending.isEmpty()) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION,
                    "This change breaks the rules of " + offending.size() + " connected edge(s).",
                    List.of(), Map.of("edgeIds", offending));
        }
        node.update(node.getBuildingId(), values, clock.instant());
        return nodeRepository.saveAndFlush(node);
    }

    /**
     * G4. Locations always block deletion; edges block it unless {@code deleteEdges}, in which
     * case they are deleted in the same transaction (with their obstacle history, by cascade).
     *
     * @return the edges deleted with the node
     */
    @Transactional
    public List<NavigationEdge> delete(NavigationNode node, boolean deleteEdges) {
        List<NavigationEdge> edges = edgeRepository.findTouchingNode(node.getId());
        long locations = locationService.countByNode(node.getId());
        if (locations > 0 || (!edges.isEmpty() && !deleteEdges)) {
            String detail = locations > 0
                    ? "Locations use this node. Move or delete them first."
                    : "Edges connect to this node. Delete them first, or confirm deleting them with the node.";
            throw new DomainException(ErrorCode.HAS_DEPENDENTS, detail, List.of(),
                    Map.of("edges", (long) edges.size(), "locations", locations));
        }
        edgeRepository.deleteAll(edges);
        edgeRepository.flush();
        nodeRepository.delete(node);
        nodeRepository.flush();
        return edges;
    }

    /** Position and floor facts of a node for the graph rules. */
    @Transactional(readOnly = true)
    public GraphRules.NodeGeometry geometry(NavigationNode node) {
        Floor floor = floorService.get(node.getFloorId());
        return new GraphRules.NodeGeometry(node.getId(), node.getBuildingId(), node.getFloorId(), node.getType(),
                node.getX().doubleValue(), node.getY().doubleValue(), floor.getElevationMeters().doubleValue());
    }

    private void validate(Floor floor, NavigationNode.NodeValues values, Long currentId) {
        List<FieldError> errors = GraphRules.checkNodeInsideFloor(
                values.x(), values.y(), floor.getWidthMeters(), floor.getDepthMeters());
        if (!errors.isEmpty()) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION, "The node must lie inside its floor.", errors,
                    Map.of());
        }
        nodeRepository.findByBuildingIdAndCode(floor.getBuildingId(), values.code())
                .filter(existing -> !existing.getId().equals(currentId))
                .ifPresent(existing -> {
                    String message = "This building already has a node with this code.";
                    throw new DomainException(ErrorCode.DUPLICATE, message, List.of(new FieldError("code", message)),
                            Map.of());
                });
    }

    private Floor requireFloor(long floorId) {
        return floorService.find(floorId).orElseThrow(() -> invalid("floorId", "This floor does not exist."));
    }

    private static DomainException invalid(String field, String message) {
        return new DomainException(ErrorCode.VALIDATION_FAILED, message, List.of(new FieldError(field, message)),
                Map.of());
    }

    /** Insertion-ordered map helper for callers building lookups. */
    static <T> Map<Long, T> indexById(List<T> items, Function<T, Long> id) {
        Map<Long, T> index = new LinkedHashMap<>();
        items.forEach(item -> index.put(id.apply(item), item));
        return index;
    }
}
