package com.nexus.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.nexus.graph.GraphLoader;
import com.nexus.routing.model.Edge;
import com.nexus.routing.model.EdgeType;
import com.nexus.routing.model.Graph;
import com.nexus.routing.model.NavigationPreferences;
import com.nexus.routing.model.Node;
import com.nexus.routing.model.RouteResult;
import com.nexus.routing.model.RouteStatus;
import com.nexus.support.IntegrationTest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * PRD SC-2, SC-3 and SC-4 on the seed building exactly as Flyway loads it and {@link GraphLoader}
 * converts it (IMPLEMENTATION_PLAN T5.6, DATABASE.md §10.4). The engine-only copy of the design is
 * tested in {@code routing-engine}; this test proves the SQL seed and the loader match it.
 */
class SeedGraphAllPairsTest extends IntegrationTest {
    private static final double TOLERANCE = 1e-9;
    private static final List<NavigationPreferences> PREFERENCES = List.of(
            NavigationPreferences.defaults(),
            new NavigationPreferences(false, true, false),
            new NavigationPreferences(true, false, false),
            new NavigationPreferences(false, false, true));

    @Autowired
    private GraphLoader graphLoader;

    private final DijkstraPathfinder dijkstra = new DijkstraPathfinder();
    private final AStarPathfinder aStar = new AStarPathfinder();
    private final EuclideanHeuristic heuristic = new EuclideanHeuristic();

    private Graph seed;
    private List<Long> nodeIds;

    @BeforeEach
    void loadSeed() {
        seed = graphLoader.load(seedBuildingId());
        nodeIds = jdbcTemplate.queryForList(
                "select id from nexus.navigation_nodes where building_id = ? order by id", Long.class,
                seedBuildingId());
    }

    @Test
    void loadedSeedHasTheDesignedShapeAndMeetsTheStraightLineRule() {
        assertThat(nodeIds).hasSizeBetween(20, 30);
        assertThat(seed.edges()).hasSize(30);
        assertThat(seed.edges()).noneMatch(Edge::blocked).allMatch(Edge::available);
        assertThat(seed.edges()).filteredOn(edge -> edge.type() == EdgeType.STAIRS).noneMatch(Edge::accessible);
        assertThat(seed.edges()).filteredOn(edge -> !edge.bidirectional()).hasSize(1);
        for (Edge edge : seed.edges()) {
            double straightLine = heuristic.estimate(seed.node(edge.sourceNodeId()), seed.node(edge.targetNodeId()));
            assertThat(edge.distanceMeters()).as("edge %d", edge.id()).isGreaterThanOrEqualTo(straightLine - TOLERANCE);
        }
    }

    /** SC-2: identical status and distance for every ordered pair, under every preference set. */
    @Test
    void dijkstraAndAStarReturnIdenticalDistancesForEveryPair() {
        for (Graph graph : List.of(seed, withElevatorsUnavailable(seed))) {
            for (NavigationPreferences preferences : PREFERENCES) {
                for (long[] pair : pairs()) {
                    RouteResult d = dijkstra.findRoute(graph, pair[0], pair[1], preferences, false);
                    RouteResult a = aStar.findRoute(graph, pair[0], pair[1], preferences, false);
                    String context = preferences + " " + pair[0] + "→" + pair[1];
                    assertThat(a.status()).as(context).isEqualTo(d.status());
                    assertThat(a.noRouteReason()).as(context).isEqualTo(d.noRouteReason());
                    if (d.status() == RouteStatus.FOUND) {
                        assertThat(a.totalDistanceMeters()).as(context)
                                .isCloseTo(d.totalDistanceMeters(), within(TOLERANCE));
                    }
                }
            }
        }
    }

    /** SC-3: averaged over all pairs, A* explores fewer nodes than Dijkstra. */
    @Test
    void aStarExploresFewerNodesOnAverage() {
        long dijkstraExplored = 0;
        long aStarExplored = 0;
        for (long[] pair : pairs()) {
            dijkstraExplored += dijkstra.findRoute(seed, pair[0], pair[1], NavigationPreferences.defaults(), false)
                    .exploredNodeCount();
            aStarExplored += aStar.findRoute(seed, pair[0], pair[1], NavigationPreferences.defaults(), false)
                    .exploredNodeCount();
        }
        assertThat(aStarExplored).isLessThan(dijkstraExplored);
    }

    /** SC-4: no wheelchair route uses stairs, an inaccessible edge or an unavailable elevator. */
    @Test
    void wheelchairRoutesNeverUseExcludedEdges() {
        NavigationPreferences wheelchair = new NavigationPreferences(true, false, false);
        for (Graph graph : List.of(seed, withElevatorsUnavailable(seed))) {
            Map<Long, Edge> edgesById = graph.edges().stream()
                    .collect(Collectors.toMap(Edge::id, Function.identity()));
            for (long[] pair : pairs()) {
                for (PathfindingAlgorithm algorithm : List.of(dijkstra, aStar)) {
                    for (long edgeId : algorithm.findRoute(graph, pair[0], pair[1], wheelchair, false).edgeIds()) {
                        Edge edge = edgesById.get(edgeId);
                        assertThat(edge.type()).isNotEqualTo(EdgeType.STAIRS);
                        assertThat(edge.accessible()).isTrue();
                        assertThat(edge.available()).isTrue();
                    }
                }
            }
        }
    }

    private List<long[]> pairs() {
        List<long[]> pairs = new ArrayList<>();
        for (long source : nodeIds) {
            for (long destination : nodeIds) {
                if (source != destination) {
                    pairs.add(new long[] {source, destination});
                }
            }
        }
        return pairs;
    }

    private static Graph withElevatorsUnavailable(Graph graph) {
        List<Node> nodes = graph.edges().stream()
                .flatMap(edge -> java.util.stream.Stream.of(edge.sourceNodeId(), edge.targetNodeId()))
                .distinct()
                .map(graph::node)
                .toList();
        List<Edge> edges = graph.edges().stream()
                .map(edge -> edge.type() == EdgeType.ELEVATOR
                        ? new Edge(edge.id(), edge.sourceNodeId(), edge.targetNodeId(), edge.type(),
                                edge.distanceMeters(), edge.bidirectional(), edge.accessible(), edge.blocked(), false)
                        : edge)
                .toList();
        return new Graph(nodes, edges);
    }
}
