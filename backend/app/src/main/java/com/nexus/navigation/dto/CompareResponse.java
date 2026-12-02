package com.nexus.navigation.dto;

import java.util.List;

/** API.md N3 response: {@code results} is always {@code [ASTAR, DIJKSTRA]}. */
public record CompareResponse(List<AlgorithmResultResponse> results, boolean sameDistance, int runs) {

    public CompareResponse {
        results = List.copyOf(results);
    }
}
