package com.nexus.admin;

import com.nexus.admin.dto.BuildingRequests;
import com.nexus.building.Building;
import com.nexus.building.BuildingService;
import com.nexus.building.dto.AdminBuildingResponse;
import com.nexus.common.event.GraphChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** B1–B4. Every method requires ADMIN (second enforcement layer, ARCHITECTURE §7.5). */
@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminBuildingService {

    static final List<String> SORTS = List.of("name", "updatedAt");

    private final BuildingService buildingService;
    private final ApplicationEventPublisher eventPublisher;

    public AdminBuildingService(BuildingService buildingService, ApplicationEventPublisher eventPublisher) {
        this.buildingService = buildingService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public ListResponse<AdminBuildingResponse> list(ListQuery query) {
        List<AdminBuildingResponse> rows = buildingService.listAll().stream().map(AdminBuildingResponse::from).toList();
        return query.page(rows, Map.of(
                "name", Comparator.comparing(AdminBuildingResponse::name, String.CASE_INSENSITIVE_ORDER),
                "updatedAt", Comparator.comparing(AdminBuildingResponse::updatedAt)));
    }

    @Transactional
    public AdminBuildingResponse create(BuildingRequests.Create request) {
        Building building = buildingService.create(request.name(), request.description(), request.address());
        eventPublisher.publishEvent(new GraphChangedEvent(building.getId()));
        return AdminBuildingResponse.from(building);
    }

    @Transactional
    public AdminBuildingResponse update(long id, BuildingRequests.Update request) {
        Building building = buildingService.update(id, request.version(), request.name(), request.description(),
                request.address());
        eventPublisher.publishEvent(new GraphChangedEvent(id));
        return AdminBuildingResponse.from(building);
    }

    @Transactional
    public void delete(long id) {
        buildingService.delete(id);
        eventPublisher.publishEvent(new GraphChangedEvent(id));
    }
}
