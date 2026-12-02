package com.nexus.admin;

import com.nexus.admin.dto.FloorRequests;
import com.nexus.building.BuildingService;
import com.nexus.building.Floor;
import com.nexus.building.FloorService;
import com.nexus.building.Location;
import com.nexus.building.LocationService;
import com.nexus.building.dto.AdminFloorResponse;
import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.event.GraphChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.EdgeService;
import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** F1–F4, including the rules that involve nodes, locations and vertical edges. */
@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminFloorService {

    static final List<String> SORTS = List.of("level");
    /** PRD A8: default elevation is level × 4.00 m. */
    static final BigDecimal DEFAULT_FLOOR_HEIGHT_METERS = new BigDecimal("4.00");

    private final BuildingService buildingService;
    private final FloorService floorService;
    private final LocationService locationService;
    private final NodeService nodeService;
    private final EdgeService edgeService;
    private final ApplicationEventPublisher eventPublisher;

    public AdminFloorService(
            BuildingService buildingService,
            FloorService floorService,
            LocationService locationService,
            NodeService nodeService,
            EdgeService edgeService,
            ApplicationEventPublisher eventPublisher) {
        this.buildingService = buildingService;
        this.floorService = floorService;
        this.locationService = locationService;
        this.nodeService = nodeService;
        this.edgeService = edgeService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public ListResponse<AdminFloorResponse> list(long buildingId, ListQuery query) {
        buildingService.get(buildingId);
        List<AdminFloorResponse> rows = floorService.findByBuilding(buildingId).stream()
                .map(AdminFloorResponse::from)
                .toList();
        return query.page(rows, Map.of("level", Comparator.comparingInt(AdminFloorResponse::level)));
    }

    @Transactional
    public AdminFloorResponse create(FloorRequests.Create request) {
        if (!buildingService.exists(request.buildingId())) {
            throw new DomainException(ErrorCode.VALIDATION_FAILED, "This building does not exist.",
                    List.of(new FieldError("buildingId", "This building does not exist.")), Map.of());
        }
        Floor floor = floorService.create(request.buildingId(), values(request.level(), request.name(),
                request.shortLabel(), request.elevationMeters(), request.widthMeters(), request.depthMeters()));
        eventPublisher.publishEvent(new GraphChangedEvent(floor.getBuildingId()));
        return AdminFloorResponse.from(floor);
    }

    /** F3: shrinking must keep every node and room inside; a new elevation must keep vertical edges valid. */
    @Transactional
    public AdminFloorResponse update(long id, FloorRequests.Update request) {
        Floor floor = floorService.get(id);
        Floor.FloorValues values = values(request.level(), request.name(), request.shortLabel(),
                request.elevationMeters(), request.widthMeters(), request.depthMeters());
        checkContentsFit(floor, values);
        if (values.elevationMeters().compareTo(floor.getElevationMeters()) != 0) {
            List<Long> broken = edgeService.edgesBrokenByFloorElevation(id, values.elevationMeters().doubleValue());
            if (!broken.isEmpty()) {
                throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION,
                        "This elevation makes " + broken.size() + " stair or elevator edge(s) shorter than the straight line.",
                        List.of(new FieldError("elevationMeters", "Update the distances of the listed edges first.")),
                        Map.of("edgeIds", broken));
            }
        }
        Floor updated = floorService.update(floor, request.version(), values);
        eventPublisher.publishEvent(new GraphChangedEvent(updated.getBuildingId()));
        return AdminFloorResponse.from(updated);
    }

    /** F4: only when the floor has no nodes and no locations. */
    @Transactional
    public void delete(long id) {
        Floor floor = floorService.get(id);
        long nodes = nodeService.countByFloor(id);
        long locations = floorService.countLocations(id);
        if (nodes > 0 || locations > 0) {
            throw new DomainException(ErrorCode.HAS_DEPENDENTS,
                    "This floor still has " + nodes + " node(s) and " + locations + " location(s). Delete them first.",
                    List.of(), Map.of("nodes", nodes, "locations", locations));
        }
        floorService.delete(floor);
        eventPublisher.publishEvent(new GraphChangedEvent(floor.getBuildingId()));
    }

    private void checkContentsFit(Floor floor, Floor.FloorValues values) {
        List<FieldError> errors = new ArrayList<>();
        BigDecimal width = values.widthMeters();
        BigDecimal depth = values.depthMeters();
        List<NavigationNode> nodes = nodeService.findByFloor(floor.getId());
        if (nodes.stream().anyMatch(node -> node.getX().compareTo(width) > 0)) {
            errors.add(new FieldError("widthMeters", "Some nodes would fall outside the new width."));
        }
        if (nodes.stream().anyMatch(node -> node.getY().compareTo(depth) > 0)) {
            errors.add(new FieldError("depthMeters", "Some nodes would fall outside the new depth."));
        }
        List<Location> locations = locationService.findByBuilding(floor.getBuildingId()).stream()
                .filter(location -> location.getFloorId().equals(floor.getId()))
                .toList();
        if (locations.stream().anyMatch(location -> location.getRectX().add(location.getRectWidth()).compareTo(width) > 0)) {
            errors.add(new FieldError("widthMeters", "Some rooms would fall outside the new width."));
        }
        if (locations.stream().anyMatch(location -> location.getRectY().add(location.getRectDepth()).compareTo(depth) > 0)) {
            errors.add(new FieldError("depthMeters", "Some rooms would fall outside the new depth."));
        }
        if (!errors.isEmpty()) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION,
                    "The floor is too small for the nodes and rooms on it.", errors, Map.of());
        }
    }

    private static Floor.FloorValues values(int level, String name, String shortLabel, BigDecimal elevation,
            BigDecimal width, BigDecimal depth) {
        BigDecimal resolvedElevation = elevation != null ? elevation
                : DEFAULT_FLOOR_HEIGHT_METERS.multiply(BigDecimal.valueOf(level));
        return new Floor.FloorValues(level, name, shortLabel, resolvedElevation, width, depth);
    }
}
