package com.nexus.navigation;

import com.nexus.common.event.EdgeRemovedEvent;
import com.nexus.common.event.EdgeStatusChangedEvent;
import com.nexus.navigation.dto.RouteResponse;
import com.nexus.realtime.RealtimePublisher;
import com.nexus.routing.model.RouteStatus;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * After a closure (or an edge delete, AP5) commits, recalculates every active route that used the
 * edge and pushes {@code REROUTED} or {@code NO_ROUTE} to its topic (PRD FR-OBS-05/06,
 * ARCHITECTURE §6.3). Each route is isolated: one failure becomes {@code RECALCULATION_FAILED}
 * for that route only.
 */
@Service
public class RerouteService {

    static final String RECALCULATION_FAILED = "RECALCULATION_FAILED";
    private static final Logger LOGGER = LoggerFactory.getLogger(RerouteService.class);

    private final ActiveRouteRegistry activeRouteRegistry;
    private final NavigationService navigationService;
    private final RealtimePublisher realtimePublisher;

    public RerouteService(ActiveRouteRegistry activeRouteRegistry, NavigationService navigationService,
            RealtimePublisher realtimePublisher) {
        this.activeRouteRegistry = activeRouteRegistry;
        this.navigationService = navigationService;
        this.realtimePublisher = realtimePublisher;
    }

    // Runs after commit with the finished transaction suspended, so recalculation reads the new
    // edge status and history writes commit on their own.
    @Order(RealtimePublisher.STATUS_ORDER + 1)
    @TransactionalEventListener
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public void onEdgeStatusChanged(EdgeStatusChangedEvent event) {
        if (event.closesEdge()) {
            rerouteRoutesUsing(event.edgeId(), event.edgeLabel());
        }
    }

    @Order(RealtimePublisher.STATUS_ORDER + 1)
    @TransactionalEventListener
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public void onEdgeRemoved(EdgeRemovedEvent event) {
        rerouteRoutesUsing(event.edgeId(), event.edgeLabel());
    }

    /** @return the number of routes processed */
    int rerouteRoutesUsing(long edgeId, String edgeLabel) {
        List<ActiveRoute> affected = activeRouteRegistry.findUsingEdge(edgeId);
        for (ActiveRoute route : affected) {
            reroute(route, edgeId, edgeLabel);
        }
        if (!affected.isEmpty()) {
            LOGGER.info("reroute_completed edgeId={} routes={}", edgeId, affected.size());
        }
        return affected.size();
    }

    private void reroute(ActiveRoute route, long edgeId, String edgeLabel) {
        try {
            RouteResponse response = navigationService.recalculate(route);
            if (response.status() == RouteStatus.FOUND) {
                realtimePublisher.rerouted(route.routeId(), response, edgeId, edgeLabel);
            } else {
                realtimePublisher.noRoute(route.routeId(), response.reason().name(), edgeId, edgeLabel);
            }
        } catch (RuntimeException exception) {
            LOGGER.error("reroute_failed edgeId={}", edgeId, exception);
            activeRouteRegistry.remove(route.routeId());
            realtimePublisher.noRoute(route.routeId(), RECALCULATION_FAILED, edgeId, edgeLabel);
        }
    }
}
