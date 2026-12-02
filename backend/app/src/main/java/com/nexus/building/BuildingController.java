package com.nexus.building;

import com.nexus.building.dto.BuildingMapResponse;
import com.nexus.building.dto.BuildingResponse;
import com.nexus.common.web.ItemsResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** P1, P2 (public). */
@RestController
@RequestMapping("/api/buildings")
public class BuildingController {

    private final BuildingService buildingService;
    private final BuildingMapService buildingMapService;

    public BuildingController(BuildingService buildingService, BuildingMapService buildingMapService) {
        this.buildingService = buildingService;
        this.buildingMapService = buildingMapService;
    }

    @GetMapping
    ItemsResponse<BuildingResponse> list() {
        return new ItemsResponse<>(buildingService.listByName().stream().map(BuildingResponse::from).toList());
    }

    @GetMapping("/{buildingId}/map")
    BuildingMapResponse map(@PathVariable long buildingId) {
        return buildingMapService.map(buildingId);
    }
}
