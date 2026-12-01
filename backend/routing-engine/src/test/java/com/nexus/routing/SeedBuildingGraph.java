package com.nexus.routing;

import com.nexus.routing.model.Edge;
import com.nexus.routing.model.EdgeType;
import com.nexus.routing.model.Graph;
import com.nexus.routing.model.Node;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.UnaryOperator;

/**
 * Seed building graph design — IC6 / IMPLEMENTATION_PLAN T5.1 (designed by Person 3 for
 * Person 4's {@code R__sample_building.sql}). This fixture is the engine-side copy of that design;
 * the all-pairs tests (PRD SC-2/3/4) run on it until the seed can be loaded through
 * {@code GraphLoader} (T5.4).
 *
 * <p>"NEXUS Demo Block": three floors, 60 m × 30 m, G at 0.00 m, Floor 1 at 4.00 m, Floor 2 at
 * 8.00 m. A main east–west corridor (y = 15) with a service corridor behind it (y = 25) that
 * links the stairs and elevator landings on the ground floor. Stairs A serve G↔1↔2, stairs B
 * serve G↔1 only, and one elevator shaft serves all floors.
 *
 * <p>Distances: same-floor edges equal the straight-line length rounded up to 0.1 m; stair
 * edges are 6.0 m (straight line 4.0 m); elevator edges are 4.0 m. Every edge therefore meets the
 * "distance ≥ straight line" rule the A* heuristic relies on.
 *
 * <table>
 *   <caption>Scenario edges (DATABASE.md §10.4 comment header)</caption>
 *   <tr><th>Scenario</th><th>Edge</th><th>Effect</th></tr>
 *   <tr><td>T3 longer route</td><td>{@link #CORRIDOR_G_WEST} 3–4</td>
 *       <td>Main Entrance → Restroom G detours via the service corridor</td></tr>
 *   <tr><td>T4 unreachable</td><td>{@link #DOOR_WC_G02_EDGE} 4–10</td>
 *       <td>Restroom G (only door) becomes unreachable</td></tr>
 *   <tr><td>T6/T8 elevator outage</td><td>{@link #ELEVATOR_G_F1}, {@link #ELEVATOR_F1_F2}</td>
 *       <td>Floor 2 is reachable only by stairs A</td></tr>
 *   <tr><td>T9 one-way</td><td>{@link #CORRIDOR_G_EAST} 4 → 5</td>
 *       <td>Security turnstile; westbound traffic uses the service corridor</td></tr>
 * </table>
 */
final class SeedBuildingGraph {
    static final double FLOOR_1_ELEVATION = 4.0;
    static final double FLOOR_2_ELEVATION = 8.0;

    // Ground floor nodes
    static final long ENTRANCE_MAIN = 1;
    static final long ENTRANCE_EAST = 2;
    static final long JCT_G_01 = 3;
    static final long JCT_G_02 = 4;
    static final long JCT_G_03 = 5;
    static final long STAIRS_A_G = 6;
    static final long ELEV_A_G = 7;
    static final long STAIRS_B_G = 8;
    static final long DOOR_LIB_G01 = 9;
    static final long DOOR_WC_G02 = 10;
    // Floor 1 nodes
    static final long JCT_F1_01 = 12;
    static final long JCT_F1_02 = 13;
    static final long JCT_F1_03 = 14;
    static final long STAIRS_A_F1 = 15;
    static final long ELEV_A_F1 = 16;
    static final long STAIRS_B_F1 = 17;
    static final long DOOR_LAB_101 = 18;
    static final long DOOR_OFF_102 = 19;
    static final long DOOR_WC_103 = 20;
    // Floor 2 nodes
    static final long JCT_F2_01 = 21;
    static final long JCT_F2_02 = 22;
    static final long STAIRS_A_F2 = 23;
    static final long ELEV_A_F2 = 24;
    static final long DOOR_LAB_201 = 25;
    static final long DOOR_LAB_202 = 26;
    static final long DOOR_SEM_203 = 27;

    // Scenario edges
    static final long CORRIDOR_G_WEST = 102;
    static final long CORRIDOR_G_EAST = 103;
    static final long DOOR_WC_G02_EDGE = 109;
    static final long ELEVATOR_G_F1 = 401;
    static final long ELEVATOR_F1_F2 = 402;

    /**
     * Nodes users can choose: both entrances and every door with a location (≥ 10 locations:
     * Library, Restroom G02, Lab 101, Office 102, Restroom 103, Lab 201, Lab 202, Seminar 203 and
     * the two entrances).
     */
    static final List<Long> LOCATION_NODES = List.of(ENTRANCE_MAIN, ENTRANCE_EAST, DOOR_LIB_G01,
            DOOR_WC_G02, DOOR_LAB_101, DOOR_OFF_102, DOOR_WC_103, DOOR_LAB_201, DOOR_LAB_202,
            DOOR_SEM_203);

    private static final List<Node> NODES = List.of(
            new Node(ENTRANCE_MAIN, 5, 15, 0),
            new Node(ENTRANCE_EAST, 58, 15, 0),
            new Node(JCT_G_01, 12, 15, 0),
            new Node(JCT_G_02, 30, 15, 0),
            new Node(JCT_G_03, 48, 15, 0),
            new Node(STAIRS_A_G, 12, 25, 0),
            new Node(ELEV_A_G, 30, 25, 0),
            new Node(STAIRS_B_G, 48, 25, 0),
            new Node(DOOR_LIB_G01, 20, 8, 0),
            new Node(DOOR_WC_G02, 40, 8, 0),
            new Node(JCT_F1_01, 12, 15, FLOOR_1_ELEVATION),
            new Node(JCT_F1_02, 30, 15, FLOOR_1_ELEVATION),
            new Node(JCT_F1_03, 48, 15, FLOOR_1_ELEVATION),
            new Node(STAIRS_A_F1, 12, 25, FLOOR_1_ELEVATION),
            new Node(ELEV_A_F1, 30, 25, FLOOR_1_ELEVATION),
            new Node(STAIRS_B_F1, 48, 25, FLOOR_1_ELEVATION),
            new Node(DOOR_LAB_101, 20, 8, FLOOR_1_ELEVATION),
            new Node(DOOR_OFF_102, 40, 8, FLOOR_1_ELEVATION),
            new Node(DOOR_WC_103, 52, 22, FLOOR_1_ELEVATION),
            new Node(JCT_F2_01, 12, 15, FLOOR_2_ELEVATION),
            new Node(JCT_F2_02, 30, 15, FLOOR_2_ELEVATION),
            new Node(STAIRS_A_F2, 12, 25, FLOOR_2_ELEVATION),
            new Node(ELEV_A_F2, 30, 25, FLOOR_2_ELEVATION),
            new Node(DOOR_LAB_201, 20, 8, FLOOR_2_ELEVATION),
            new Node(DOOR_LAB_202, 40, 8, FLOOR_2_ELEVATION),
            new Node(DOOR_SEM_203, 6, 8, FLOOR_2_ELEVATION));

    private static final List<Edge> EDGES = List.of(
            // Ground floor
            corridor(101, ENTRANCE_MAIN, JCT_G_01, 7.0),
            corridor(CORRIDOR_G_WEST, JCT_G_01, JCT_G_02, 18.0),
            new Edge(CORRIDOR_G_EAST, JCT_G_02, JCT_G_03, EdgeType.CORRIDOR, 18.0, false, true, false, true),
            corridor(104, JCT_G_03, ENTRANCE_EAST, 10.0),
            corridor(105, JCT_G_01, STAIRS_A_G, 10.0),
            corridor(106, JCT_G_02, ELEV_A_G, 10.0),
            corridor(107, JCT_G_03, STAIRS_B_G, 10.0),
            door(108, JCT_G_01, DOOR_LIB_G01, 10.7),
            door(DOOR_WC_G02_EDGE, JCT_G_02, DOOR_WC_G02, 12.3),
            corridor(110, STAIRS_A_G, ELEV_A_G, 18.0),
            corridor(111, ELEV_A_G, STAIRS_B_G, 18.0),
            // Floor 1
            corridor(201, JCT_F1_01, JCT_F1_02, 18.0),
            corridor(202, JCT_F1_02, JCT_F1_03, 18.0),
            corridor(203, JCT_F1_01, STAIRS_A_F1, 10.0),
            corridor(204, JCT_F1_02, ELEV_A_F1, 10.0),
            corridor(205, JCT_F1_03, STAIRS_B_F1, 10.0),
            door(206, JCT_F1_01, DOOR_LAB_101, 10.7),
            door(207, JCT_F1_02, DOOR_OFF_102, 12.3),
            door(208, JCT_F1_03, DOOR_WC_103, 8.1),
            // Floor 2
            corridor(301, JCT_F2_01, JCT_F2_02, 18.0),
            corridor(302, JCT_F2_01, STAIRS_A_F2, 10.0),
            corridor(303, JCT_F2_02, ELEV_A_F2, 10.0),
            door(304, JCT_F2_01, DOOR_LAB_201, 10.7),
            door(305, JCT_F2_02, DOOR_LAB_202, 12.3),
            door(306, JCT_F2_01, DOOR_SEM_203, 9.3),
            // Vertical connections
            new Edge(ELEVATOR_G_F1, ELEV_A_G, ELEV_A_F1, EdgeType.ELEVATOR, 4.0, true, true, false, true),
            new Edge(ELEVATOR_F1_F2, ELEV_A_F1, ELEV_A_F2, EdgeType.ELEVATOR, 4.0, true, true, false, true),
            stairs(501, STAIRS_A_G, STAIRS_A_F1),
            stairs(502, STAIRS_A_F1, STAIRS_A_F2),
            stairs(503, STAIRS_B_G, STAIRS_B_F1));

    private SeedBuildingGraph() {
    }

    static Graph graph() {
        return new Graph(NODES, EDGES);
    }

    /** The seed with selected edges changed, e.g. blocked or elevator unavailable. */
    static Graph withEdges(Map<Long, UnaryOperator<Edge>> changes) {
        Map<Long, Edge> edges = new LinkedHashMap<>();
        for (Edge edge : EDGES) {
            edges.put(edge.id(), changes.getOrDefault(edge.id(), UnaryOperator.identity()).apply(edge));
        }
        return new Graph(NODES, new ArrayList<>(edges.values()));
    }

    static Edge blocked(Edge edge) {
        return new Edge(edge.id(), edge.sourceNodeId(), edge.targetNodeId(), edge.type(), edge.distanceMeters(),
                edge.bidirectional(), edge.accessible(), true, edge.available());
    }

    static Edge unavailable(Edge edge) {
        return new Edge(edge.id(), edge.sourceNodeId(), edge.targetNodeId(), edge.type(), edge.distanceMeters(),
                edge.bidirectional(), edge.accessible(), edge.blocked(), false);
    }

    static List<Node> nodes() {
        return NODES;
    }

    private static Edge corridor(long id, long source, long target, double distance) {
        return new Edge(id, source, target, EdgeType.CORRIDOR, distance, true, true, false, true);
    }

    private static Edge door(long id, long source, long target, double distance) {
        return new Edge(id, source, target, EdgeType.DOOR, distance, true, true, false, true);
    }

    private static Edge stairs(long id, long source, long target) {
        return new Edge(id, source, target, EdgeType.STAIRS, 6.0, true, false, false, true);
    }
}
