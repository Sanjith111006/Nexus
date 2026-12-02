package com.nexus.building;

import com.nexus.building.dto.SearchResultResponse;
import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.error.VersionCheck;
import java.time.Clock;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Locations: map payload, search (P3) and single-feature rules for admin writes (L1–L4). */
@Service
public class LocationService {

    public static final int SEARCH_DEFAULT_LIMIT = 10;
    public static final int SEARCH_MAX_LIMIT = 20;
    public static final int SEARCH_QUERY_MAX_LENGTH = 100;

    private final LocationRepository locationRepository;
    private final FloorRepository floorRepository;
    private final BuildingService buildingService;
    private final Clock clock;

    public LocationService(
            LocationRepository locationRepository,
            FloorRepository floorRepository,
            BuildingService buildingService,
            Clock clock) {
        this.locationRepository = locationRepository;
        this.floorRepository = floorRepository;
        this.buildingService = buildingService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Location> findByBuilding(long buildingId) {
        return locationRepository.findByBuildingId(buildingId);
    }

    @Transactional(readOnly = true)
    public List<Location> findByNode(long nodeId) {
        return locationRepository.findByNodeId(nodeId);
    }

    @Transactional(readOnly = true)
    public List<Location> findByNodes(Collection<Long> nodeIds) {
        return nodeIds.isEmpty() ? List.of() : locationRepository.findByNodeIdIn(nodeIds);
    }

    @Transactional(readOnly = true)
    public Optional<Location> find(long id) {
        return locationRepository.findById(id);
    }

    /** @throws DomainException {@code 404 NOT_FOUND} */
    @Transactional(readOnly = true)
    public Location get(long id) {
        return find(id).orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Location " + id + " does not exist."));
    }

    @Transactional(readOnly = true)
    public long countByNode(long nodeId) {
        return locationRepository.countByNodeId(nodeId);
    }

    /**
     * P3 search: case-insensitive substring match on name and room code, optional type filter,
     * ranked per AP4 (exact room code, name prefix, name contains, then alphabetical).
     *
     * @param query trimmed query, or {@code null} when only {@code type} is given
     */
    @Transactional(readOnly = true)
    public List<SearchResultResponse> search(long buildingId, String query, LocationType type, int limit) {
        if (!buildingService.exists(buildingId)) {
            throw new DomainException(ErrorCode.NOT_FOUND, "Building " + buildingId + " does not exist.");
        }
        Map<Long, Floor> floors = floorRepository.findByBuildingIdOrderByLevelAsc(buildingId).stream()
                .collect(Collectors.toMap(Floor::getId, Function.identity()));
        String needle = query == null ? null : query.toLowerCase(Locale.ROOT);
        return locationRepository.findByBuildingId(buildingId).stream()
                .filter(location -> type == null || location.getType() == type)
                .filter(location -> needle == null || matches(location, needle))
                .sorted(Comparator.comparingInt((Location location) -> rank(location, needle))
                        .thenComparing(Location::getName, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(Location::getId))
                .limit(limit)
                .map(location -> SearchResultResponse.from(location, floors.get(location.getFloorId())))
                .toList();
    }

    @Transactional
    public Location create(Location.LocationValues values) {
        requireUniqueRoomCode(values, null);
        return locationRepository.saveAndFlush(new Location(values, clock.instant()));
    }

    @Transactional
    public Location update(Location location, long version, Location.LocationValues values) {
        VersionCheck.require(location.getVersion(), version);
        requireUniqueRoomCode(values, location.getId());
        location.update(values, clock.instant());
        return locationRepository.saveAndFlush(location);
    }

    @Transactional
    public void delete(Location location) {
        locationRepository.delete(location);
        locationRepository.flush();
    }

    private void requireUniqueRoomCode(Location.LocationValues values, Long currentId) {
        if (values.roomCode() == null) {
            return;
        }
        boolean taken = locationRepository.findByFloorIdAndRoomCode(values.floorId(), values.roomCode())
                .filter(other -> !other.getId().equals(currentId))
                .isPresent();
        if (taken) {
            String message = "This floor already has a location with this room code.";
            throw new DomainException(ErrorCode.DUPLICATE, message, List.of(new FieldError("roomCode", message)), Map.of());
        }
    }

    private static boolean matches(Location location, String needle) {
        return location.getName().toLowerCase(Locale.ROOT).contains(needle)
                || (location.getRoomCode() != null && location.getRoomCode().toLowerCase(Locale.ROOT).contains(needle));
    }

    private static int rank(Location location, String needle) {
        if (needle == null) {
            return 0;
        }
        String name = location.getName().toLowerCase(Locale.ROOT);
        if (location.getRoomCode() != null && location.getRoomCode().toLowerCase(Locale.ROOT).equals(needle)) {
            return 0;
        }
        if (name.startsWith(needle)) {
            return 1;
        }
        if (name.contains(needle)) {
            return 2;
        }
        return 3;
    }
}
