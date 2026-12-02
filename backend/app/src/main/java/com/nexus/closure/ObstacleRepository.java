package com.nexus.closure;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ObstacleRepository extends JpaRepository<Obstacle, Long> {

    @Query("select o from Obstacle o where o.edgeId = :edgeId and o.resolvedAt is null")
    Optional<Obstacle> findActiveByEdgeId(@Param("edgeId") long edgeId);

    /** DATABASE.md Q8: active obstacles of a building. */
    @Query(value = "select o.* from nexus.obstacles o join nexus.navigation_edges e on e.id = o.edge_id "
            + "where e.building_id = :buildingId and o.resolved_at is null", nativeQuery = true)
    List<Obstacle> findActiveByBuildingId(@Param("buildingId") long buildingId);

    /** DATABASE.md Q10: obstacle history of a building. */
    @Query(value = "select o.* from nexus.obstacles o join nexus.navigation_edges e on e.id = o.edge_id "
            + "where e.building_id = :buildingId", nativeQuery = true)
    List<Obstacle> findByBuildingId(@Param("buildingId") long buildingId);
}
