package com.nexus.admin;

import com.nexus.admin.dto.NodeRequests;
import com.nexus.building.BuildingService;
import com.nexus.common.event.EdgeRemovedEvent;
import com.nexus.common.event.GraphChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.NavigationEdge;
import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeService;
import com.nexus.graph.NodeType;
import com.nexus.graph.dto.AdminNodeResponse;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** G1–G4. */
@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminNodeService {

    static final List<String> SORTS = List.of("code");

    private final BuildingService buildingService;
    private final NodeService nodeService;
    private final ApplicationEventPublisher eventPublisher;

    public AdminNodeService(BuildingService buildingService, NodeService nodeService,
            ApplicationEventPublisher eventPublisher) {
        this.buildingService = buildingService;
        this.nodeService = nodeService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public ListResponse<AdminNodeResponse> list(long buildingId, Long floorId, NodeType type, String q, ListQuery query) {
        buildingService.get(buildingId);
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase(Locale.ROOT);
        List<AdminNodeResponse> rows = nodeService.findByBuilding(buildingId).stream()
                .filter(node -> floorId == null || node.getFloorId().equals(floorId))
                .filter(node -> type == null || node.getType() == type)
                .filter(node -> needle == null || node.getCode().toLowerCase(Locale.ROOT).contains(needle)
                        || (node.getName() != null && node.getName().toLowerCase(Locale.ROOT).contains(needle)))
                .map(AdminNodeResponse::from)
                .toList();
        return query.page(rows, Map.of("code", Comparator.comparing(AdminNodeResponse::code)));
    }

    @Transactional
    public AdminNodeResponse create(NodeRequests.Create request) {
        NavigationNode node = nodeService.create(values(request));
        eventPublisher.publishEvent(new GraphChangedEvent(node.getBuildingId()));
        return AdminNodeResponse.from(node);
    }

    @Transactional
    public AdminNodeResponse update(long id, NodeRequests.Update request) {
        NavigationNode node = nodeService.get(id);
        NavigationNode updated = nodeService.update(node, request.version(), values(request.values()));
        eventPublisher.publishEvent(new GraphChangedEvent(updated.getBuildingId()));
        return AdminNodeResponse.from(updated);
    }

    /** G4: with {@code deleteEdges}, the node's edges go too and routes using them are rerouted. */
    @Transactional
    public void delete(long id, boolean deleteEdges) {
        NavigationNode node = nodeService.get(id);
        List<NavigationEdge> removed = nodeService.delete(node, deleteEdges);
        removed.forEach(edge ->
                eventPublisher.publishEvent(new EdgeRemovedEvent(node.getBuildingId(), edge.getId(), edge.getLabel())));
        eventPublisher.publishEvent(new GraphChangedEvent(node.getBuildingId()));
    }

    /** {@code selectable} defaults to true for entrances only (API.md G2). */
    private static NavigationNode.NodeValues values(NodeRequests.Create request) {
        boolean selectable = request.selectable() != null ? request.selectable() : request.type() == NodeType.ENTRANCE;
        return new NavigationNode.NodeValues(request.floorId(), request.code(), request.name(), request.type(),
                request.x(), request.y(), selectable);
    }
}
