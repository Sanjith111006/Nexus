package com.nexus.closure;

import com.nexus.building.BuildingService;
import com.nexus.closure.dto.ClosuresResponse;
import com.nexus.closure.dto.EdgeClosureResponse;
import com.nexus.closure.dto.EdgeStatusResponse;
import com.nexus.closure.dto.ObstacleResponse;
import com.nexus.common.event.EdgeStatusChangedEvent;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import com.nexus.graph.EdgeService;
import com.nexus.graph.NavigationEdge;
import com.nexus.graph.dto.AdminEdgeResponse;
import com.nexus.navigation.ActiveRouteRegistry;
import com.nexus.routing.model.EdgeType;
import com.nexus.user.ActorRef;
import com.nexus.user.UserService;
import java.time.Clock;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Corridor closures and elevator availability (PRD D3 a, FR-OBS-01/02, C1–C5). Keeps the
 * invariant {@code edge.blocked ⇔ exactly one active obstacle} inside one transaction; status
 * messages and rerouting run after commit via {@link EdgeStatusChangedEvent}.
 */
@Service
public class ClosureService {

    private final EdgeService edgeService;
    private final ObstacleRepository obstacleRepository;
    private final BuildingService buildingService;
    private final UserService userService;
    private final ActiveRouteRegistry activeRouteRegistry;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    public ClosureService(
            EdgeService edgeService,
            ObstacleRepository obstacleRepository,
            BuildingService buildingService,
            UserService userService,
            ActiveRouteRegistry activeRouteRegistry,
            ApplicationEventPublisher eventPublisher,
            Clock clock) {
        this.edgeService = edgeService;
        this.obstacleRepository = obstacleRepository;
        this.buildingService = buildingService;
        this.userService = userService;
        this.activeRouteRegistry = activeRouteRegistry;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    /** Active obstacle reasons of a building by edge ID, for the public map (DATABASE.md Q8). */
    @Transactional(readOnly = true)
    public Map<Long, String> activeReasons(long buildingId) {
        return obstacleRepository.findActiveByBuildingId(buildingId).stream()
                .filter(obstacle -> obstacle.getReason() != null)
                .collect(Collectors.toMap(Obstacle::getEdgeId, Obstacle::getReason, (first, second) -> first));
    }

    /** C1. Idempotent: an already-blocked edge keeps its reason and reports no affected routes. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public EdgeClosureResponse block(long edgeId, String reason, Long actorId) {
        NavigationEdge edge = edgeService.get(edgeId);
        if (edge.isBlocked()) {
            return new EdgeClosureResponse(AdminEdgeResponse.from(edge, activeReason(edgeId)), 0);
        }
        NavigationEdge blocked = edgeService.setBlocked(edge, true);
        obstacleRepository.saveAndFlush(new Obstacle(edgeId, reason, actorId, clock.instant()));
        int affected = activeRouteRegistry.countUsingEdge(edgeId);
        eventPublisher.publishEvent(new EdgeStatusChangedEvent(blocked.getBuildingId(), edgeId, blocked.getLabel(),
                true, blocked.isAvailable(), reason, true));
        return new EdgeClosureResponse(AdminEdgeResponse.from(blocked, reason), affected);
    }

    /** C2. Idempotent; resolves the active obstacle and does not change active routes. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public EdgeStatusResponse unblock(long edgeId, Long actorId) {
        NavigationEdge edge = edgeService.get(edgeId);
        if (!edge.isBlocked()) {
            return new EdgeStatusResponse(AdminEdgeResponse.from(edge, null));
        }
        obstacleRepository.findActiveByEdgeId(edgeId).ifPresent(obstacle -> {
            obstacle.resolve(actorId, clock.instant());
            obstacleRepository.saveAndFlush(obstacle);
        });
        NavigationEdge unblocked = edgeService.setBlocked(edge, false);
        eventPublisher.publishEvent(new EdgeStatusChangedEvent(unblocked.getBuildingId(), edgeId, unblocked.getLabel(),
                false, unblocked.isAvailable(), null, false));
        return new EdgeStatusResponse(AdminEdgeResponse.from(unblocked, null));
    }

    /** C3. Elevators only; making one unavailable reroutes like a block. Idempotent. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public EdgeClosureResponse setAvailability(long edgeId, boolean available) {
        NavigationEdge edge = edgeService.get(edgeId);
        String reason = edge.isBlocked() ? activeReason(edgeId) : null;
        if (edge.getType() == EdgeType.ELEVATOR && edge.isAvailable() == available) {
            return new EdgeClosureResponse(AdminEdgeResponse.from(edge, reason), 0);
        }
        NavigationEdge updated = edgeService.setAvailable(edge, available);
        int affected = available ? 0 : activeRouteRegistry.countUsingEdge(edgeId);
        eventPublisher.publishEvent(new EdgeStatusChangedEvent(updated.getBuildingId(), edgeId, updated.getLabel(),
                updated.isBlocked(), available, reason, !available));
        return new EdgeClosureResponse(AdminEdgeResponse.from(updated, reason), affected);
    }

    /** C4. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ClosuresResponse closures(long buildingId) {
        buildingService.get(buildingId);
        List<NavigationEdge> edges = edgeService.findByBuilding(buildingId);
        Map<Long, Obstacle> active = obstacleRepository.findActiveByBuildingId(buildingId).stream()
                .collect(Collectors.toMap(Obstacle::getEdgeId, Function.identity(), (first, second) -> first));
        Function<Long, ActorRef> actors = UserService.actorLookup(userService.namesById(active.values().stream()
                .map(Obstacle::getCreatedBy).filter(java.util.Objects::nonNull).collect(Collectors.toSet())));
        List<ClosuresResponse.BlockedEdge> blocked = edges.stream()
                .filter(NavigationEdge::isBlocked)
                .sorted(Comparator.comparing(NavigationEdge::getId))
                .map(edge -> {
                    Obstacle obstacle = active.get(edge.getId());
                    String reason = obstacle == null ? null : obstacle.getReason();
                    return new ClosuresResponse.BlockedEdge(AdminEdgeResponse.from(edge, reason), reason,
                            obstacle == null ? edge.getUpdatedAt() : obstacle.getCreatedAt(),
                            obstacle == null ? null : actors.apply(obstacle.getCreatedBy()));
                })
                .toList();
        List<AdminEdgeResponse> unavailable = edges.stream()
                .filter(edge -> edge.getType() == EdgeType.ELEVATOR && !edge.isAvailable())
                .sorted(Comparator.comparing(NavigationEdge::getId))
                .map(edge -> AdminEdgeResponse.from(edge,
                        active.containsKey(edge.getId()) ? active.get(edge.getId()).getReason() : null))
                .toList();
        return new ClosuresResponse(blocked, unavailable);
    }

    /** C5: newest first by default. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ListResponse<ObstacleResponse> obstacles(long buildingId, Long edgeId, Boolean active, ListQuery query) {
        buildingService.get(buildingId);
        List<Obstacle> obstacles = obstacleRepository.findByBuildingId(buildingId).stream()
                .filter(obstacle -> edgeId == null || obstacle.getEdgeId().equals(edgeId))
                .filter(obstacle -> active == null || obstacle.isActive() == active)
                .toList();
        Map<Long, String> labels = edgeService.findByBuilding(buildingId).stream()
                .filter(edge -> edge.getLabel() != null)
                .collect(Collectors.toMap(NavigationEdge::getId, NavigationEdge::getLabel));
        Set<Long> actorIds = new HashSet<>();
        obstacles.forEach(obstacle -> {
            if (obstacle.getCreatedBy() != null) {
                actorIds.add(obstacle.getCreatedBy());
            }
            if (obstacle.getResolvedBy() != null) {
                actorIds.add(obstacle.getResolvedBy());
            }
        });
        Function<Long, ActorRef> actors = UserService.actorLookup(userService.namesById(actorIds));
        List<ObstacleResponse> rows = obstacles.stream()
                .map(obstacle -> new ObstacleResponse(obstacle.getId(), obstacle.getEdgeId(),
                        labels.get(obstacle.getEdgeId()), obstacle.getReason(), obstacle.getCreatedAt(),
                        actors.apply(obstacle.getCreatedBy()), obstacle.getResolvedAt(),
                        actors.apply(obstacle.getResolvedBy())))
                .toList();
        return query.page(rows, Map.of("createdAt",
                Comparator.comparing(ObstacleResponse::createdAt).thenComparing(ObstacleResponse::id)));
    }

    /** The active obstacle's reason for one edge, or null. */
    @Transactional(readOnly = true)
    public String activeReason(long edgeId) {
        return obstacleRepository.findActiveByEdgeId(edgeId).map(Obstacle::getReason).orElse(null);
    }
}
