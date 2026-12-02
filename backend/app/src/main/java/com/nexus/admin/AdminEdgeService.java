package com.nexus.admin;

import com.nexus.admin.dto.EdgeRequests;
import com.nexus.building.BuildingService;
import com.nexus.closure.ClosureService;
import com.nexus.common.event.EdgeRemovedEvent;
import com.nexus.common.event.GraphChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.EdgeService;
import com.nexus.graph.NavigationEdge;
import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeService;
import com.nexus.graph.dto.AdminEdgeResponse;
import com.nexus.routing.model.EdgeType;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** E1–E4. All graph rules are enforced by {@link EdgeService}. */
@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminEdgeService {

    static final List<String> SORTS = List.of("id", "label");

    /** API.md E1 {@code status} filter. */
    public enum EdgeStatusFilter {
        OPEN,
        BLOCKED,
        UNAVAILABLE
    }

    private final BuildingService buildingService;
    private final NodeService nodeService;
    private final EdgeService edgeService;
    private final ClosureService closureService;
    private final ApplicationEventPublisher eventPublisher;

    public AdminEdgeService(
            BuildingService buildingService,
            NodeService nodeService,
            EdgeService edgeService,
            ClosureService closureService,
            ApplicationEventPublisher eventPublisher) {
        this.buildingService = buildingService;
        this.nodeService = nodeService;
        this.edgeService = edgeService;
        this.closureService = closureService;
        this.eventPublisher = eventPublisher;
    }

    /** {@code floorId} matches edges touching that floor. */
    @Transactional(readOnly = true)
    public ListResponse<AdminEdgeResponse> list(long buildingId, Long floorId, EdgeType type, EdgeStatusFilter status,
            ListQuery query) {
        buildingService.get(buildingId);
        Set<Long> floorNodes = floorId == null ? Set.of()
                : nodeService.findByFloor(floorId).stream().map(NavigationNode::getId).collect(Collectors.toSet());
        Map<Long, String> reasons = closureService.activeReasons(buildingId);
        List<AdminEdgeResponse> rows = edgeService.findByBuilding(buildingId).stream()
                .filter(edge -> floorId == null || floorNodes.contains(edge.getSourceNodeId())
                        || floorNodes.contains(edge.getTargetNodeId()))
                .filter(edge -> type == null || edge.getType() == type)
                .filter(edge -> status == null || matches(edge, status))
                .map(edge -> AdminEdgeResponse.from(edge, reasons.get(edge.getId())))
                .toList();
        return query.page(rows, Map.of(
                "id", Comparator.comparingLong(AdminEdgeResponse::id),
                "label", Comparator.comparing(AdminEdgeResponse::label, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER))));
    }

    @Transactional
    public AdminEdgeResponse create(EdgeRequests.Create request) {
        NavigationEdge edge = edgeService.create(values(request));
        eventPublisher.publishEvent(new GraphChangedEvent(edge.getBuildingId()));
        return AdminEdgeResponse.from(edge, null);
    }

    @Transactional
    public AdminEdgeResponse update(long id, EdgeRequests.Update request) {
        NavigationEdge edge = edgeService.get(id);
        NavigationEdge updated = edgeService.update(edge, request.version(), values(request.values()));
        eventPublisher.publishEvent(new GraphChangedEvent(updated.getBuildingId()));
        return AdminEdgeResponse.from(updated, closureService.activeReason(id));
    }

    /** E4: active routes using the edge are rerouted like a block (AP5). */
    @Transactional
    public void delete(long id) {
        NavigationEdge edge = edgeService.get(id);
        edgeService.delete(edge);
        eventPublisher.publishEvent(new EdgeRemovedEvent(edge.getBuildingId(), edge.getId(), edge.getLabel()));
        eventPublisher.publishEvent(new GraphChangedEvent(edge.getBuildingId()));
    }

    private static boolean matches(NavigationEdge edge, EdgeStatusFilter status) {
        return switch (status) {
            case BLOCKED -> edge.isBlocked();
            case UNAVAILABLE -> !edge.isAvailable();
            case OPEN -> !edge.isBlocked() && edge.isAvailable();
        };
    }

    /** Defaults: two-way; accessible unless stairs (API.md E2). */
    private static NavigationEdge.EdgeValues values(EdgeRequests.Create request) {
        boolean bidirectional = request.bidirectional() == null || request.bidirectional();
        boolean accessible = request.accessible() != null ? request.accessible() : request.type() != EdgeType.STAIRS;
        return new NavigationEdge.EdgeValues(request.sourceNodeId(), request.targetNodeId(), request.type(),
                request.label(), request.distanceMeters(), bidirectional, accessible);
    }
}
