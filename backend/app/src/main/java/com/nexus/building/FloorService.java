package com.nexus.building;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.error.VersionCheck;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Floors: reads for maps and graph checks, and the single-feature rules for admin writes
 * (F1–F4): level/label uniqueness and elevation order (DATABASE.md §4.3). Rules that involve
 * nodes and locations are checked by the admin service before calling this one.
 */
@Service
public class FloorService {

    private final FloorRepository floorRepository;
    private final LocationRepository locationRepository;
    private final Clock clock;

    public FloorService(FloorRepository floorRepository, LocationRepository locationRepository, Clock clock) {
        this.floorRepository = floorRepository;
        this.locationRepository = locationRepository;
        this.clock = clock;
    }

    /** Ordered by level ascending (API.md P2). */
    @Transactional(readOnly = true)
    public List<Floor> findByBuilding(long buildingId) {
        return floorRepository.findByBuildingIdOrderByLevelAsc(buildingId);
    }

    @Transactional(readOnly = true)
    public Optional<Floor> find(long id) {
        return floorRepository.findById(id);
    }

    /** @throws DomainException {@code 404 NOT_FOUND} */
    @Transactional(readOnly = true)
    public Floor get(long id) {
        return find(id).orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Floor " + id + " does not exist."));
    }

    @Transactional(readOnly = true)
    public List<Floor> findAllById(Iterable<Long> ids) {
        return floorRepository.findAllById(ids);
    }

    @Transactional(readOnly = true)
    public long countLocations(long floorId) {
        return locationRepository.countByFloorId(floorId);
    }

    @Transactional
    public Floor create(long buildingId, Floor.FloorValues values) {
        validate(buildingId, null, values);
        return floorRepository.saveAndFlush(new Floor(buildingId, values, clock.instant()));
    }

    @Transactional
    public Floor update(Floor floor, long version, Floor.FloorValues values) {
        VersionCheck.require(floor.getVersion(), version);
        validate(floor.getBuildingId(), floor.getId(), values);
        floor.update(values, clock.instant());
        return floorRepository.saveAndFlush(floor);
    }

    @Transactional
    public void delete(Floor floor) {
        floorRepository.delete(floor);
        floorRepository.flush();
    }

    private void validate(long buildingId, Long currentId, Floor.FloorValues values) {
        List<Floor> others = findByBuilding(buildingId).stream()
                .filter(other -> !other.getId().equals(currentId))
                .toList();
        if (others.stream().anyMatch(other -> other.getLevel() == values.level())) {
            throw duplicate("level", "This building already has a floor with this level.");
        }
        if (others.stream().anyMatch(other -> other.getShortLabel().equals(values.shortLabel()))) {
            throw duplicate("shortLabel", "This building already has a floor with this short label.");
        }
        // DATABASE.md §4.3: a higher level never has a lower elevation.
        boolean outOfOrder = others.stream().anyMatch(other ->
                (other.getLevel() < values.level() && other.getElevationMeters().compareTo(values.elevationMeters()) > 0)
                        || (other.getLevel() > values.level()
                                && other.getElevationMeters().compareTo(values.elevationMeters()) < 0));
        if (outOfOrder) {
            throw new DomainException(ErrorCode.GRAPH_RULE_VIOLATION,
                    "Floor elevations must increase with level.",
                    List.of(new FieldError("elevationMeters",
                            "Must be between the elevations of the floors below and above.")),
                    Map.of());
        }
    }

    private static DomainException duplicate(String field, String message) {
        return new DomainException(ErrorCode.DUPLICATE, message, List.of(new FieldError(field, message)), Map.of());
    }
}
