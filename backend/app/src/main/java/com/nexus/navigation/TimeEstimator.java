package com.nexus.navigation;

import com.nexus.common.config.RoutingProperties;
import com.nexus.routing.model.EdgeType;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Estimated walking time (PRD FR-NAV-09, D6): total distance at the configured walking speed, plus
 * a fixed penalty per floor change — per elevator edge and per stair flight. Rounded to whole seconds.
 */
@Component
public class TimeEstimator {

    private final double walkingSpeedMetersPerSecond;
    private final double elevatorPenaltySeconds;
    private final double stairsPenaltySeconds;

    @Autowired
    public TimeEstimator(RoutingProperties properties) {
        this(properties.walkingSpeedMetersPerSecond().doubleValue(), properties.elevatorPenaltySeconds().doubleValue(),
                properties.stairsPenaltySeconds().doubleValue());
    }

    TimeEstimator(double walkingSpeedMetersPerSecond, double elevatorPenaltySeconds, double stairsPenaltySeconds) {
        this.walkingSpeedMetersPerSecond = walkingSpeedMetersPerSecond;
        this.elevatorPenaltySeconds = elevatorPenaltySeconds;
        this.stairsPenaltySeconds = stairsPenaltySeconds;
    }

    /** @param edges the route's edges as (type, distance) pairs in order */
    public int estimateSeconds(List<RouteEdge> edges) {
        double seconds = 0;
        for (RouteEdge edge : edges) {
            seconds += edge.distanceMeters() / walkingSpeedMetersPerSecond;
            if (edge.type() == EdgeType.ELEVATOR) {
                seconds += elevatorPenaltySeconds;
            } else if (edge.type() == EdgeType.STAIRS) {
                seconds += stairsPenaltySeconds;
            }
        }
        return (int) Math.round(seconds);
    }

    /** The two facts about an edge the estimate needs. */
    public record RouteEdge(EdgeType type, double distanceMeters) {
    }
}
