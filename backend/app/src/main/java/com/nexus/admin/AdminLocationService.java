package com.nexus.admin;

import com.nexus.admin.dto.LocationRequests;
import com.nexus.building.BuildingService;
import com.nexus.building.Floor;
import com.nexus.building.FloorService;
import com.nexus.building.Location;
import com.nexus.building.LocationService;
import com.nexus.building.LocationType;
import com.nexus.building.dto.AdminLocationResponse;
import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.event.GraphChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.GraphRules;
import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeService;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** L1–L4: the location's node must be on its floor and the room must fit inside the floor. */
@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminLocationService {

    static final List<String> SORTS = List.of("name", "roomCode");

    private final BuildingService buildingService;
    private final FloorService floorService;
    private final LocationService locationService;
    private final NodeService nodeService;
    private final ApplicationEventPublisher eventPublisher;

    public AdminLocationService(
            BuildingService buildingService,
            FloorService floorService,
            LocationService locationService,
            NodeService nodeService,
            ApplicationEventPublisher eventPublisher) {
        this.buildingService = buildingService;
        this.floorService = floorService;
        this.locationService = locationService;
        this.nodeService = nodeService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public ListResponse<AdminLocationResponse> list(long buildingId, Long floorId, LocationType type, String q,
            ListQuery query) {
        buildingService.get(buildingId);
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase(Locale.ROOT);
        List<AdminLocationResponse> rows = locationService.findByBuilding(buildingId).stream()
                .filter(location -> floorId == null || location.getFloorId().equals(floorId))
                .filter(location -> type == null || location.getType() == type)
                .filter(location -> needle == null || location.getName().toLowerCase(Locale.ROOT).contains(needle)
                        || (location.getRoomCode() != null
                                && location.getRoomCode().toLowerCase(Locale.ROOT).contains(needle)))
                .map(AdminLocationResponse::from)
                .toList();
        return query.page(rows, Map.of(
                "name", Comparator.comparing(AdminLocationResponse::name, String.CASE_INSENSITIVE_ORDER),
                "roomCode", Comparator.comparing(AdminLocationResponse::roomCode,
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER))));
    }

    @Transactional
    public AdminLocationResponse create(LocationRequests.Create request) {
        Floor floor = validate(request);
        Location location = locationService.create(values(request));
        eventPublisher.publishEvent(new GraphChangedEvent(floor.getBuildingId()));
        return AdminLocationResponse.from(location);
    }

    @Transactional
    public AdminLocationResponse update(long id, LocationRequests.Update request) {
        Location location = locationService.get(id);
        Floor floor = validate(request.values());
        Location updated = locationService.update(location, request.version(), values(request.values()));
        eventPublisher.publishEvent(new GraphChangedEvent(floor.getBuildingId()));
        return AdminLocationResponse.from(updated);
    }

    /** L4: nothing depends on a location. */
    @Transactional
    public void delete(long id) {
        Location location = locationService.get(id);
        Floor floor = floorService.get(location.getFloorId());
        locationService.delete(location);
        eventPublisher.publishEvent(new GraphChangedEvent(floor.getBuildingId()));
    }

    private Floor validate(LocationRequests.Create request) {
        Optional<Floor> floor = floorService.find(request.floorId());
        if (floor.isEmpty()) {
            throw invalid("floorId", "This floor does not exist.");
        }
        Optional<NavigationNode> node = nodeService.find(request.nodeId());
        if (node.isEmpty() || !node.get().getFloorId().equals(request.floorId())) {
            throw invalid("nodeId", "Choose a node on the same floor as the location.");
        }
        List<FieldError> errors = GraphRules.checkRectInsideFloor(request.rect().x(), request.rect().y(),
                request.rect().width(), request.rect().depth(), floor.get().getWidthMeters(),
                floor.get().getDepthMeters());
        if (!errors.isEmpty()) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION, "The room must lie inside its floor.", errors,
                    Map.of());
        }
        return floor.get();
    }

    private static Location.LocationValues values(LocationRequests.Create request) {
        return new Location.LocationValues(request.floorId(), request.nodeId(), request.name(), request.roomCode(),
                request.type(), request.description(), request.rect().x(), request.rect().y(), request.rect().width(),
                request.rect().depth());
    }

    private static DomainException invalid(String field, String message) {
        return new DomainException(ErrorCode.VALIDATION_FAILED, message, List.of(new FieldError(field, message)), Map.of());
    }
}
