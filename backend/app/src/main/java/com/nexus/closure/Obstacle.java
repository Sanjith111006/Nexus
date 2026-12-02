package com.nexus.closure;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** DATABASE.md §4.7: one blockage period of one edge; active while {@code resolvedAt} is null. */
@Entity
@Table(name = "obstacles")
public class Obstacle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "edge_id", nullable = false, updatable = false)
    private Long edgeId;

    @Column(name = "reason", length = 200, updatable = false)
    private String reason;

    @Column(name = "created_by", updatable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "resolved_by")
    private Long resolvedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    protected Obstacle() {
    }

    public Obstacle(long edgeId, String reason, Long createdBy, Instant now) {
        this.edgeId = edgeId;
        this.reason = reason;
        this.createdBy = createdBy;
        this.createdAt = now;
    }

    void resolve(Long resolvedBy, Instant now) {
        this.resolvedBy = resolvedBy;
        this.resolvedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Long getEdgeId() {
        return edgeId;
    }

    public String getReason() {
        return reason;
    }

    public Long getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Long getResolvedBy() {
        return resolvedBy;
    }

    public Instant getResolvedAt() {
        return resolvedAt;
    }

    public boolean isActive() {
        return resolvedAt == null;
    }
}
