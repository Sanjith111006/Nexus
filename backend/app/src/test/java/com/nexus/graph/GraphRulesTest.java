package com.nexus.graph;

import static org.assertj.core.api.Assertions.assertThat;

import com.nexus.common.error.FieldError;
import com.nexus.routing.model.EdgeType;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class GraphRulesTest {

    private static final GraphRules.NodeGeometry JUNCTION_G = node(1, 1, 1, NodeType.JUNCTION, 0, 0, 0);
    private static final GraphRules.NodeGeometry DOOR_G = node(2, 1, 1, NodeType.ROOM_DOOR, 3, 4, 0);
    private static final GraphRules.NodeGeometry STAIRS_G = node(3, 1, 1, NodeType.STAIRS, 10, 10, 0);
    private static final GraphRules.NodeGeometry STAIRS_1 = node(4, 1, 2, NodeType.STAIRS, 10, 10, 4);
    private static final GraphRules.NodeGeometry ELEVATOR_1 = node(5, 1, 2, NodeType.ELEVATOR, 10, 10, 4);
    private static final GraphRules.NodeGeometry OTHER_BUILDING = node(6, 2, 9, NodeType.JUNCTION, 0, 0, 0);

    @Test
    void acceptsSameFloorCorridorAtLeastAsLongAsTheStraightLine() {
        assertThat(GraphRules.checkEdge(EdgeType.CORRIDOR, JUNCTION_G, DOOR_G, new BigDecimal("5.00"), true)).isEmpty();
    }

    @Test
    void acceptsDistanceWithinRoundingTolerance() {
        assertThat(GraphRules.checkEdge(EdgeType.DOOR, JUNCTION_G, DOOR_G, new BigDecimal("4.99"), true)).isEmpty();
    }

    @Test
    void rejectsDistanceShorterThanTheStraightLineAndNamesTheMinimum() {
        List<FieldError> errors = GraphRules.checkEdge(EdgeType.CORRIDOR, JUNCTION_G, DOOR_G, new BigDecimal("4.50"), true);
        assertThat(errors).containsExactly(
                new FieldError("distanceMeters", "Must be at least 5.00 m (straight-line distance)."));
    }

    @Test
    void rejectsCorridorBetweenFloors() {
        assertThat(fields(GraphRules.checkEdge(EdgeType.CORRIDOR, STAIRS_G, STAIRS_1, new BigDecimal("6"), true)))
                .containsExactly("targetNodeId");
    }

    @Test
    void rejectsStairsOnOneFloor() {
        GraphRules.NodeGeometry otherStairs = node(7, 1, 1, NodeType.STAIRS, 10, 12, 0);
        assertThat(fields(GraphRules.checkEdge(EdgeType.STAIRS, STAIRS_G, otherStairs, new BigDecimal("6"), false)))
                .containsExactly("targetNodeId");
    }

    @Test
    void requiresMatchingNodeTypesForVerticalEdges() {
        assertThat(fields(GraphRules.checkEdge(EdgeType.STAIRS, STAIRS_G, ELEVATOR_1, new BigDecimal("6"), false)))
                .containsExactly("targetNodeId");
        assertThat(fields(GraphRules.checkEdge(EdgeType.ELEVATOR, STAIRS_G, ELEVATOR_1, new BigDecimal("6"), true)))
                .containsExactly("sourceNodeId");
    }

    @Test
    void usesElevationInTheStraightLine() {
        assertThat(fields(GraphRules.checkEdge(EdgeType.STAIRS, STAIRS_G, STAIRS_1, new BigDecimal("3.50"), false)))
                .containsExactly("distanceMeters");
        assertThat(GraphRules.checkEdge(EdgeType.STAIRS, STAIRS_G, STAIRS_1, new BigDecimal("4.00"), false)).isEmpty();
    }

    @Test
    void rejectsAccessibleStairs() {
        assertThat(fields(GraphRules.checkEdge(EdgeType.STAIRS, STAIRS_G, STAIRS_1, new BigDecimal("6"), true)))
                .containsExactly("accessible");
    }

    @Test
    void rejectsEdgesAcrossBuildings() {
        assertThat(fields(GraphRules.checkEdge(EdgeType.CORRIDOR, JUNCTION_G, OTHER_BUILDING, BigDecimal.ONE, true)))
                .containsExactly("targetNodeId");
    }

    @Test
    void checksNodeAndRoomFitInsideTheFloor() {
        BigDecimal width = new BigDecimal("60");
        BigDecimal depth = new BigDecimal("30");
        assertThat(GraphRules.checkNodeInsideFloor(new BigDecimal("60"), new BigDecimal("30"), width, depth)).isEmpty();
        assertThat(fields(GraphRules.checkNodeInsideFloor(new BigDecimal("60.01"), BigDecimal.ZERO, width, depth)))
                .containsExactly("x");
        assertThat(fields(GraphRules.checkRectInsideFloor(new BigDecimal("50"), new BigDecimal("25"),
                new BigDecimal("10"), new BigDecimal("6"), width, depth))).containsExactly("rect.depth");
    }

    private static List<String> fields(List<FieldError> errors) {
        return errors.stream().map(FieldError::field).toList();
    }

    private static GraphRules.NodeGeometry node(long id, long building, long floor, NodeType type, double x, double y,
            double elevation) {
        return new GraphRules.NodeGeometry(id, building, floor, type, x, y, elevation);
    }
}
