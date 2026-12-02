package com.nexus.building;

import com.nexus.building.dto.BuildingMapResponse;
import com.nexus.building.dto.BuildingResponse;
import com.nexus.building.dto.FloorResponse;
import com.nexus.building.dto.LocationResponse;
import com.nexus.closure.ClosureService;
import com.nexus.graph.EdgeService;
import com.nexus.graph.NavigationEdge;
import com.nexus.graph.NavigationNode;
import com.nexus.graph.NodeService;
import com.nexus.graph.dto.EdgeResponse;
import com.nexus.graph.dto.NodeResponse;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * API.md P2 map payload in five queries (building, floors, nodes, edges, locations) plus one for
 * active obstacle reasons — no N+1 (DATABASE.md Q2–Q5, Q8). Runs in one read-only transaction so
 * the snapshot is consistent.
 */
@Service
public class BuildingMapService {

    private final BuildingService buildingService;
    private final FloorService floorService;
    private final LocationService locationService;
    private final NodeService nodeService;
    private final EdgeService edgeService;
    private final ClosureService closureService;
    private final Clock clock;

    public BuildingMapService(
            BuildingService buildingService,
            FloorService floorService,
            LocationService locationService,
            NodeService nodeService,
            EdgeService edgeService,
            ClosureService closureService,
            Clock clock) {
        this.buildingService = buildingService;
        this.floorService = floorService;
        this.locationService = locationService;
        this.nodeService = nodeService;
        this.edgeService = edgeService;
        this.closureService = closureService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public BuildingMapResponse map(long buildingId) {
        Building building = buildingService.get(buildingId);
        List<FloorResponse> floors = floorService.findByBuilding(buildingId).stream().map(FloorResponse::from).toList();
        List<NodeResponse> nodes = nodeService.findByBuilding(buildingId).stream()
                .sorted(Comparator.comparing(NavigationNode::getId))
                .map(NodeResponse::from)
                .toList();
        Map<Long, String> reasons = closureService.activeReasons(buildingId);
        List<EdgeResponse> edges = edgeService.findByBuilding(buildingId).stream()
                .sorted(Comparator.comparing(NavigationEdge::getId))
                .map(edge -> EdgeResponse.from(edge, reasons.get(edge.getId())))
                .toList();
        List<LocationResponse> locations = locationService.findByBuilding(buildingId).stream()
                .sorted(Comparator.comparing(Location::getId))
                .map(LocationResponse::from)
                .toList();
        return new BuildingMapResponse(BuildingResponse.from(building), floors, nodes, edges, locations,
                clock.instant().truncatedTo(ChronoUnit.MILLIS));
    }
}
