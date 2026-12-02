package com.nexus.realtime;

import com.nexus.common.event.EdgeStatusChangedEvent;
import com.nexus.common.event.GraphChangedEvent;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends server-to-client messages. Building status is published only after the change commits
 * (ARCHITECTURE §9.4), before reroutes run. Publish failures are logged and never affect the REST
 * response (API.md §13.2).
 */
@Component
public class RealtimePublisher {

    /** Status messages go out before reroute messages for the same closure (ARCHITECTURE §6.3). */
    public static final int STATUS_ORDER = 1;

    private static final Logger LOGGER = LoggerFactory.getLogger(RealtimePublisher.class);

    private final SimpMessagingTemplate messagingTemplate;
    private final Clock clock;

    public RealtimePublisher(SimpMessagingTemplate messagingTemplate, Clock clock) {
        this.messagingTemplate = messagingTemplate;
        this.clock = clock;
    }

    @Order(STATUS_ORDER)
    @TransactionalEventListener
    public void onEdgeStatusChanged(EdgeStatusChangedEvent event) {
        send(Topics.buildingStatus(event.buildingId()), new RealtimeMessages.EdgeStatusChanged(now(), event.edgeId(),
                event.blocked(), event.available(), event.blockedReason()));
    }

    @Order(STATUS_ORDER)
    @TransactionalEventListener
    public void onGraphChanged(GraphChangedEvent event) {
        send(Topics.buildingStatus(event.buildingId()), new RealtimeMessages.GraphChanged(now()));
    }

    public void rerouted(UUID previousRouteId, Object route, long causeEdgeId, String causeLabel) {
        send(Topics.route(previousRouteId), new RealtimeMessages.Rerouted(now(), route, causeEdgeId, causeLabel));
    }

    public void noRoute(UUID routeId, String reason, long causeEdgeId, String causeLabel) {
        send(Topics.route(routeId), new RealtimeMessages.NoRoute(now(), reason, causeEdgeId, causeLabel));
    }

    private void send(String destination, Object payload) {
        try {
            messagingTemplate.convertAndSend(destination, payload);
        } catch (RuntimeException exception) {
            LOGGER.error("realtime_publish_failed destination={}", destination, exception);
        }
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}
