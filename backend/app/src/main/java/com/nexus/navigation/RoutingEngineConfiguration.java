package com.nexus.navigation;

import com.nexus.routing.AStarPathfinder;
import com.nexus.routing.DijkstraPathfinder;
import com.nexus.routing.PathfindingAlgorithm;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The stateless, thread-safe engine algorithms (ARCHITECTURE §5.2, IC2). */
@Configuration
public class RoutingEngineConfiguration {

    @Bean
    Map<Algorithm, PathfindingAlgorithm> pathfindingAlgorithms() {
        Map<Algorithm, PathfindingAlgorithm> algorithms = new EnumMap<>(Algorithm.class);
        algorithms.put(Algorithm.ASTAR, new AStarPathfinder());
        algorithms.put(Algorithm.DIJKSTRA, new DijkstraPathfinder());
        return Map.copyOf(algorithms);
    }
}
