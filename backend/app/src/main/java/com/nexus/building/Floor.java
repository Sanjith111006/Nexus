package com.nexus.building;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;

/** DATABASE.md §4.3. The plan outline is the rectangle (0,0)–(width, depth). */
@Entity
@Table(name = "floors")
public class Floor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "building_id", nullable = false, updatable = false)
    private Long buildingId;

    @Column(name = "level", nullable = false)
    private short level;

    @Column(name = "name", nullable = false, length = 60)
    private String name;

    @Column(name = "short_label", nullable = false, length = 3)
    private String shortLabel;

    @Column(name = "elevation_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal elevationMeters;

    @Column(name = "width_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal widthMeters;

    @Column(name = "depth_m", nullable = false, precision = 8, scale = 2)
    private BigDecimal depthMeters;

    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Floor() {
    }

    public Floor(long buildingId, FloorValues values, Instant now) {
        this.buildingId = buildingId;
        update(values, now);
        this.createdAt = now;
    }

    public final void update(FloorValues values, Instant now) {
        this.level = (short) values.level();
        this.name = values.name();
        this.shortLabel = values.shortLabel();
        this.elevationMeters = values.elevationMeters();
        this.widthMeters = values.widthMeters();
        this.depthMeters = values.depthMeters();
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Long getBuildingId() {
        return buildingId;
    }

    public int getLevel() {
        return level;
    }

    public String getName() {
        return name;
    }

    public String getShortLabel() {
        return shortLabel;
    }

    public BigDecimal getElevationMeters() {
        return elevationMeters;
    }

    public BigDecimal getWidthMeters() {
        return widthMeters;
    }

    public BigDecimal getDepthMeters() {
        return depthMeters;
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

    /** Validated values for creating or updating a floor. */
    public record FloorValues(
            int level,
            String name,
            String shortLabel,
            BigDecimal elevationMeters,
            BigDecimal widthMeters,
            BigDecimal depthMeters) {
    }
}
