package com.nexus.building;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface FloorRepository extends JpaRepository<Floor, Long> {

    /** DATABASE.md Q2. */
    List<Floor> findByBuildingIdOrderByLevelAsc(long buildingId);

    long countByBuildingId(long buildingId);
}
