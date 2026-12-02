package com.nexus.graph;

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

/** DATABASE.md §4.4: a graph node with plan coordinates in metres. */
@Entity
@Table(name = "navigation_nodes")
public class NavigationNode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "building_id", nullable = false)
    private Long buildingId;

    @Column(name = "floor_id", nullable = false)
    private Long floorId;

    @Column(name = "code", nullable = false, length = 40)
    private String code;

    @Column(name = "name", length = 120)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 12)
    private NodeType type;

    @Column(name = "x_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal x;

    @Column(name = "y_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal y;

    @Column(name = "selectable", nullable = false)
    private boolean selectable;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected NavigationNode() {
    }

    public NavigationNode(long buildingId, NodeValues values, Instant now) {
        update(buildingId, values, now);
        this.createdAt = now;
    }

    public final void update(long buildingId, NodeValues values, Instant now) {
        this.buildingId = buildingId;
        this.floorId = values.floorId();
        this.code = values.code();
        this.name = values.name();
        this.type = values.type();
        this.x = values.x();
        this.y = values.y();
        this.selectable = values.selectable();
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Long getBuildingId() {
        return buildingId;
    }

    public Long getFloorId() {
        return floorId;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public NodeType getType() {
        return type;
    }

    public BigDecimal getX() {
        return x;
    }

    public BigDecimal getY() {
        return y;
    }

    public boolean isSelectable() {
        return selectable;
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

    /** Validated values for creating or updating a node. */
    public record NodeValues(long floorId, String code, String name, NodeType type, BigDecimal x, BigDecimal y,
            boolean selectable) {
    }
}
