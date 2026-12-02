package com.nexus.graph;

import com.nexus.routing.model.EdgeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * DATABASE.md §4.5: a connection between two nodes with live status. {@code blocked} and
 * {@code available} change only through the closure operations (C1–C3).
 */
@Entity
@Table(name = "navigation_edges")
public class NavigationEdge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "building_id", nullable = false)
    private Long buildingId;

    @Column(name = "source_node_id", nullable = false)
    private Long sourceNodeId;

    @Column(name = "target_node_id", nullable = false)
    private Long targetNodeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 10)
    private EdgeType type;

    @Column(name = "label", length = 80)
    private String label;

    @Column(name = "distance_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal distanceMeters;

    @Column(name = "bidirectional", nullable = false)
    private boolean bidirectional;

    @Column(name = "accessible", nullable = false)
    private boolean accessible;

    @Column(name = "available", nullable = false)
    private boolean available;

    @Column(name = "blocked", nullable = false)
    private boolean blocked;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected NavigationEdge() {
    }

    public NavigationEdge(long buildingId, EdgeValues values, Instant now) {
        this.available = true;
        this.blocked = false;
        update(buildingId, values, now);
        this.createdAt = now;
    }

    public final void update(long buildingId, EdgeValues values, Instant now) {
        this.buildingId = buildingId;
        this.sourceNodeId = values.sourceNodeId();
        this.targetNodeId = values.targetNodeId();
        this.type = values.type();
        this.label = values.label();
        this.distanceMeters = values.distanceMeters();
        this.bidirectional = values.bidirectional();
        this.accessible = values.accessible();
        if (type != EdgeType.ELEVATOR) {
            // DATABASE.md edges_available_only_elevator_ck: only elevators can be unavailable.
            this.available = true;
        }
        this.updatedAt = now;
    }

    void setBlocked(boolean blocked, Instant now) {
        this.blocked = blocked;
        this.updatedAt = now;
    }

    void setAvailable(boolean available, Instant now) {
        this.available = available;
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Long getBuildingId() {
        return buildingId;
    }

    public Long getSourceNodeId() {
        return sourceNodeId;
    }

    public Long getTargetNodeId() {
        return targetNodeId;
    }

    public EdgeType getType() {
        return type;
    }

    public String getLabel() {
        return label;
    }

    public BigDecimal getDistanceMeters() {
        return distanceMeters;
    }

    public boolean isBidirectional() {
        return bidirectional;
    }

    public boolean isAccessible() {
        return accessible;
    }

    public boolean isAvailable() {
        return available;
    }

    public boolean isBlocked() {
        return blocked;
    }

    public long getVersion() {
        return version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public boolean touches(long nodeId) {
        return sourceNodeId == nodeId || targetNodeId == nodeId;
    }

    /** Validated values for creating or updating an edge. */
    public record EdgeValues(long sourceNodeId, long targetNodeId, EdgeType type, String label,
            BigDecimal distanceMeters, boolean bidirectional, boolean accessible) {
    }
}
