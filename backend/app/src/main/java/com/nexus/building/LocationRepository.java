package com.nexus.building;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface LocationRepository extends JpaRepository<Location, Long> {

    /** DATABASE.md Q5. */
    @Query("select l from Location l where l.floorId in "
            + "(select f.id from Floor f where f.buildingId = :buildingId)")
    List<Location> findByBuildingId(@Param("buildingId") long buildingId);

    List<Location> findByNodeId(long nodeId);

    Optional<Location> findByFloorIdAndRoomCode(long floorId, String roomCode);

    List<Location> findByNodeIdIn(Collection<Long> nodeIds);

    long countByFloorId(long floorId);

    long countByNodeId(long nodeId);
}
