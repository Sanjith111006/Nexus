package com.nexus.building;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.error.VersionCheck;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Buildings: public reads (P1) and the single-table rules for admin writes (B1–B4). */
@Service
public class BuildingService {

    /** API.md P1: unpaginated, capped. */
    static final int PUBLIC_LIST_CAP = 100;

    private final BuildingRepository buildingRepository;
    private final FloorRepository floorRepository;
    private final Clock clock;

    public BuildingService(BuildingRepository buildingRepository, FloorRepository floorRepository, Clock clock) {
        this.buildingRepository = buildingRepository;
        this.floorRepository = floorRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Building> listByName() {
        return buildingRepository.findAll().stream()
                .sorted(Comparator.comparing(Building::getName, String.CASE_INSENSITIVE_ORDER))
                .limit(PUBLIC_LIST_CAP)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Building> listAll() {
        return buildingRepository.findAll();
    }

    /** @throws DomainException {@code 404 NOT_FOUND} */
    @Transactional(readOnly = true)
    public Building get(long id) {
        return buildingRepository.findById(id)
                .orElseThrow(() -> new DomainException(ErrorCode.NOT_FOUND, "Building " + id + " does not exist."));
    }

    @Transactional(readOnly = true)
    public boolean exists(long id) {
        return buildingRepository.existsById(id);
    }

    @Transactional
    public Building create(String name, String description, String address) {
        requireUniqueName(name, null);
        return buildingRepository.saveAndFlush(new Building(name, description, address, clock.instant()));
    }

    @Transactional
    public Building update(long id, long version, String name, String description, String address) {
        Building building = get(id);
        VersionCheck.require(building.getVersion(), version);
        requireUniqueName(name, id);
        building.update(name, description, address, clock.instant());
        return buildingRepository.saveAndFlush(building);
    }

    /** B4: only when the building has no floors. Route history cascades (DATABASE.md §4.8). */
    @Transactional
    public void delete(long id) {
        Building building = get(id);
        long floors = floorRepository.countByBuildingId(id);
        if (floors > 0) {
            throw new DomainException(ErrorCode.HAS_DEPENDENTS,
                    "This building still has " + floors + " floor(s). Delete them first.",
                    List.of(), Map.of("floors", floors));
        }
        buildingRepository.delete(building);
        buildingRepository.flush();
    }

    private void requireUniqueName(String name, Long currentId) {
        buildingRepository.findByNameIgnoringCase(name)
                .filter(existing -> !existing.getId().equals(currentId))
                .ifPresent(existing -> {
                    throw new DomainException(ErrorCode.DUPLICATE, "A building with this name already exists.",
                            List.of(new FieldError("name", "This name is already used.")),
                            Map.of());
                });
    }
}
