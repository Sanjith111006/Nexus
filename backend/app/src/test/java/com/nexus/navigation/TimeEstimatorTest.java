package com.nexus.navigation;

import static org.assertj.core.api.Assertions.assertThat;

import com.nexus.routing.model.EdgeType;
import java.util.List;
import org.junit.jupiter.api.Test;

class TimeEstimatorTest {

    private final TimeEstimator estimator = new TimeEstimator(1.2, 20, 10);

    @Test
    void walkingTimeAtConfiguredSpeed() {
        assertThat(estimator.estimateSeconds(List.of(new TimeEstimator.RouteEdge(EdgeType.CORRIDOR, 60)))).isEqualTo(50);
    }

    @Test
    void addsPenaltyPerElevatorEdgeAndStairFlight() {
        int seconds = estimator.estimateSeconds(List.of(
                new TimeEstimator.RouteEdge(EdgeType.CORRIDOR, 12),
                new TimeEstimator.RouteEdge(EdgeType.ELEVATOR, 4),
                new TimeEstimator.RouteEdge(EdgeType.STAIRS, 6)));
        // 22 m / 1.2 = 18.3 s, + 20 s elevator + 10 s stairs = 48.3 s
        assertThat(seconds).isEqualTo(48);
    }

    @Test
    void emptyRouteTakesNoTime() {
        assertThat(estimator.estimateSeconds(List.of())).isZero();
    }
}
