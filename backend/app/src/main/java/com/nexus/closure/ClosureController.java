package com.nexus.closure;

import com.nexus.auth.CurrentUser;
import com.nexus.closure.dto.AvailabilityRequest;
import com.nexus.closure.dto.BlockEdgeRequest;
import com.nexus.closure.dto.ClosuresResponse;
import com.nexus.closure.dto.EdgeClosureResponse;
import com.nexus.closure.dto.EdgeStatusResponse;
import com.nexus.closure.dto.ObstacleResponse;
import com.nexus.common.web.ListQuery;
import com.nexus.common.web.ListResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** C1–C5 (admin only: URL rule plus service-level role check). */
@RestController
@RequestMapping("/api/admin")
public class ClosureController {

    private final ClosureService closureService;

    public ClosureController(ClosureService closureService) {
        this.closureService = closureService;
    }

    @PatchMapping("/edges/{id}/block")
    EdgeClosureResponse block(@PathVariable long id, @Valid @RequestBody(required = false) BlockEdgeRequest request) {
        String reason = request == null ? null : request.reason();
        return closureService.block(id, reason, CurrentUser.id().orElse(null));
    }

    @PatchMapping("/edges/{id}/unblock")
    EdgeStatusResponse unblock(@PathVariable long id) {
        return closureService.unblock(id, CurrentUser.id().orElse(null));
    }

    @PatchMapping("/edges/{id}/availability")
    EdgeClosureResponse availability(@PathVariable long id, @Valid @RequestBody AvailabilityRequest request) {
        return closureService.setAvailability(id, request.available());
    }

    @GetMapping("/closures")
    ClosuresResponse closures(@RequestParam long buildingId) {
        return closureService.closures(buildingId);
    }

    @GetMapping("/obstacles")
    ListResponse<ObstacleResponse> obstacles(
            @RequestParam long buildingId,
            @RequestParam(required = false) Long edgeId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset,
            @RequestParam(required = false) String sort) {
        return closureService.obstacles(buildingId, edgeId, active,
                ListQuery.of(limit, offset, sort, List.of("createdAt"), "-createdAt"));
    }
}
