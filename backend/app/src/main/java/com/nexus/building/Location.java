package com.nexus.building;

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

/** DATABASE.md §4.6. A searchable place, routed to and from through {@code nodeId}. */
@Entity
@Table(name = "locations")
public class Location {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "floor_id", nullable = false)
    private Long floorId;

    @Column(name = "node_id", nullable = false)
    private Long nodeId;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "room_code", length = 20)
    private String roomCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 10)
    private LocationType type;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "rect_x_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal rectX;

    @Column(name = "rect_y_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal rectY;

    @Column(name = "rect_width_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal rectWidth;

    @Column(name = "rect_depth_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal rectDepth;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Location() {
    }

    public Location(LocationValues values, Instant now) {
        update(values, now);
        this.createdAt = now;
    }

    public final void update(LocationValues values, Instant now) {
        this.floorId = values.floorId();
        this.nodeId = values.nodeId();
        this.name = values.name();
        this.roomCode = values.roomCode();
        this.type = values.type();
        this.description = values.description();
        this.rectX = values.rectX();
        this.rectY = values.rectY();
        this.rectWidth = values.rectWidth();
        this.rectDepth = values.rectDepth();
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Long getFloorId() {
        return floorId;
    }

    public Long getNodeId() {
        return nodeId;
    }

    public String getName() {
        return name;
    }

    public String getRoomCode() {
        return roomCode;
    }

    public LocationType getType() {
        return type;
    }

    public String getDescription() {
        return description;
    }

    public BigDecimal getRectX() {
        return rectX;
    }

    public BigDecimal getRectY() {
        return rectY;
    }

    public BigDecimal getRectWidth() {
        return rectWidth;
    }

    public BigDecimal getRectDepth() {
        return rectDepth;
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

    /** Validated values for creating or updating a location. */
    public record LocationValues(
            long floorId,
            long nodeId,
            String name,
            String roomCode,
            LocationType type,
            String description,
            BigDecimal rectX,
            BigDecimal rectY,
            BigDecimal rectWidth,
            BigDecimal rectDepth) {
    }
}
