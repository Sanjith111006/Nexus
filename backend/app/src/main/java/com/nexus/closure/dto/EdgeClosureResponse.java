package com.nexus.closure.dto;

import com.nexus.graph.dto.AdminEdgeResponse;

/** C1 and C3 response: {@code affectedRouteCount} active routes will be recalculated. */
public record EdgeClosureResponse(AdminEdgeResponse edge, int affectedRouteCount) {
}
