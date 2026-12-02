package com.nexus.closure.dto;

import com.nexus.user.ActorRef;
import java.time.Instant;

/** C5 item. */
public record ObstacleResponse(
        long id,
        long edgeId,
        String edgeLabel,
        String reason,
        Instant createdAt,
        ActorRef createdBy,
        Instant resolvedAt,
        ActorRef resolvedBy) {
}
