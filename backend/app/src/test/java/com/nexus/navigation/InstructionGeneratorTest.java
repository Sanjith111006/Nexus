package com.nexus.navigation;

import static org.assertj.core.api.Assertions.assertThat;

import com.nexus.graph.NodeType;
import com.nexus.navigation.InstructionGenerator.FloorInfo;
import com.nexus.navigation.InstructionGenerator.PathEdge;
import com.nexus.navigation.InstructionGenerator.PathNode;
import com.nexus.navigation.dto.InstructionKind;
import com.nexus.navigation.dto.InstructionResponse;
import com.nexus.routing.model.EdgeType;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class InstructionGeneratorTest {

    private static final Map<Long, FloorInfo> FLOORS = Map.of(
            1L, new FloorInfo(1, 0, "Ground"), 2L, new FloorInfo(2, 1, "Floor 1"), 3L, new FloorInfo(3, 2, "Floor 2"));

    private final InstructionGenerator generator = new InstructionGenerator();

    @Test
    void namesStartTurnsFloorChangeAndDestination() {
        // East along y = 15, then south (y grows downward, so that is a right turn), then up two floors.
        List<PathNode> nodes = List.of(
                node(1, 1, NodeType.ENTRANCE, 5, 15, "Main Entrance"),
                node(2, 1, NodeType.JUNCTION, 30, 15, "main junction"),
                node(3, 1, NodeType.ELEVATOR, 30, 25, null),
                node(4, 2, NodeType.ELEVATOR, 30, 25, null),
                node(5, 3, NodeType.ELEVATOR, 30, 25, null),
                node(6, 3, NodeType.JUNCTION, 30, 15, null),
                node(7, 3, NodeType.ROOM_DOOR, 40, 8, "Electronics Lab (202)"));
        List<PathEdge> edges = List.of(
                edge(EdgeType.CORRIDOR, 25), edge(EdgeType.CORRIDOR, 10), edge(EdgeType.ELEVATOR, 4),
                edge(EdgeType.ELEVATOR, 4), edge(EdgeType.CORRIDOR, 10), edge(EdgeType.DOOR, 12.3));

        List<InstructionResponse> steps = generator.generate(nodes, edges, FLOORS, "Electronics Lab (202)");

        assertThat(steps).extracting(InstructionResponse::kind).containsExactly(
                InstructionKind.START, InstructionKind.RIGHT, InstructionKind.ELEVATOR_UP, InstructionKind.STRAIGHT,
                InstructionKind.SLIGHT_RIGHT, InstructionKind.ARRIVE);
        assertThat(steps.get(0).text()).isEqualTo("Start at Main Entrance");
        assertThat(steps.get(4).text()).isEqualTo("Bear right at the junction");
        assertThat(steps.get(0).distanceMeters()).isEqualTo(25);
        assertThat(steps.get(1).text()).isEqualTo("Turn right at the main junction");
        assertThat(steps.get(2).text()).isEqualTo("Take the elevator up to Floor 2");
        assertThat(steps.get(2).targetFloorId()).isEqualTo(3L);
        assertThat(steps.get(2).distanceMeters()).isEqualTo(8);
        assertThat(steps.get(3).text()).isEqualTo("Continue on Floor 2");
        assertThat(steps.get(5).text()).isEqualTo("Arrive at Electronics Lab (202)");
        assertThat(steps).extracting(InstructionResponse::index).containsExactly(0, 1, 2, 3, 4, 5);
    }

    @Test
    void namesStairsDownAndMergesStraightJunctions() {
        List<PathNode> nodes = List.of(
                node(1, 2, NodeType.ROOM_DOOR, 0, 15, "Lab"),
                node(2, 2, NodeType.JUNCTION, 10, 15, null),
                node(3, 2, NodeType.STAIRS, 20, 15, null),
                node(4, 1, NodeType.STAIRS, 20, 15, null));
        List<PathEdge> edges = List.of(edge(EdgeType.CORRIDOR, 10), edge(EdgeType.CORRIDOR, 10), edge(EdgeType.STAIRS, 6));

        List<InstructionResponse> steps = generator.generate(nodes, edges, FLOORS, "Stairs");

        assertThat(steps).extracting(InstructionResponse::kind)
                .containsExactly(InstructionKind.START, InstructionKind.STAIRS_DOWN, InstructionKind.ARRIVE);
        assertThat(steps.get(0).distanceMeters()).isEqualTo(20);
        assertThat(steps.get(1).text()).isEqualTo("Take the stairs down to Ground");
    }

    @Test
    void classifiesTurnAngles() {
        PathNode origin = node(1, 1, NodeType.JUNCTION, 0, 0, null);
        PathNode east = node(2, 1, NodeType.JUNCTION, 10, 0, null);
        assertThat(InstructionGenerator.turnAt(origin, east, node(3, 1, NodeType.JUNCTION, 20, 1, null)))
                .isEqualTo(InstructionKind.STRAIGHT);
        assertThat(InstructionGenerator.turnAt(origin, east, node(3, 1, NodeType.JUNCTION, 20, -7, null)))
                .isEqualTo(InstructionKind.SLIGHT_LEFT);
        assertThat(InstructionGenerator.turnAt(origin, east, node(3, 1, NodeType.JUNCTION, 10, -10, null)))
                .isEqualTo(InstructionKind.LEFT);
        assertThat(InstructionGenerator.turnAt(origin, east, node(3, 1, NodeType.JUNCTION, 10, 10, null)))
                .isEqualTo(InstructionKind.RIGHT);
    }

    @Test
    void singleNodePathIsAlreadyThere() {
        List<InstructionResponse> steps = generator.generate(
                List.of(node(1, 1, NodeType.ENTRANCE, 0, 0, "Main Entrance")), List.of(), FLOORS, "Main Entrance");
        assertThat(steps).singleElement().satisfies(step -> {
            assertThat(step.kind()).isEqualTo(InstructionKind.ARRIVE);
            assertThat(step.text()).isEqualTo("You are already at Main Entrance");
        });
    }

    @Test
    void unnamedNodesGetGenericLandmarks() {
        assertThat(InstructionGenerator.landmark(node(1, 1, NodeType.JUNCTION, 0, 0, null))).isEqualTo("the junction");
        assertThat(InstructionGenerator.landmark(node(1, 1, NodeType.JUNCTION, 0, 0, "Library"))).isEqualTo("Library");
    }

    private static PathNode node(long id, long floor, NodeType type, double x, double y, String name) {
        return new PathNode(id, floor, type, x, y, name);
    }

    private static PathEdge edge(EdgeType type, double distance) {
        return new PathEdge(0, type, distance);
    }
}
