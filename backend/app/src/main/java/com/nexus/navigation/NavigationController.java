package com.nexus.navigation;

import com.nexus.auth.CurrentUser;
import com.nexus.common.web.ItemsResponse;
import com.nexus.navigation.dto.AlgorithmInfoResponse;
import com.nexus.navigation.dto.CompareRequest;
import com.nexus.navigation.dto.CompareResponse;
import com.nexus.navigation.dto.PreferencesRequest;
import com.nexus.navigation.dto.RouteRequest;
import com.nexus.navigation.dto.RouteResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** N1–N3. "No route" is a {@code 200} result, not an error (ARCHITECTURE §8.2). */
@RestController
@RequestMapping("/api/navigation")
public class NavigationController {

    private final NavigationService navigationService;

    public NavigationController(NavigationService navigationService) {
        this.navigationService = navigationService;
    }

    @GetMapping("/algorithms")
    ItemsResponse<AlgorithmInfoResponse> algorithms() {
        return new ItemsResponse<>(navigationService.algorithms());
    }

    @PostMapping("/route")
    RouteResponse route(@Valid @RequestBody RouteRequest request) {
        return navigationService.route(new NavigationService.RouteCommand(request.buildingId(),
                request.sourceNodeId(), request.destinationNodeId(), request.destinationLocationId(),
                request.algorithm() == null ? Algorithm.ASTAR : request.algorithm(),
                PreferencesRequest.toEngine(request.preferences()), request.previousRouteId(),
                CurrentUser.id().orElse(null)));
    }

    @PostMapping("/compare")
    CompareResponse compare(@Valid @RequestBody CompareRequest request) {
        return navigationService.compare(request.buildingId(), request.sourceNodeId(), request.destinationNodeId(),
                PreferencesRequest.toEngine(request.preferences()));
    }
}
