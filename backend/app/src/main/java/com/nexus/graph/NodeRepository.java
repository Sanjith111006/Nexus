package com.nexus.graph;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface NodeRepository extends JpaRepository<NavigationNode, Long> {

    /** DATABASE.md Q3. */
    List<NavigationNode> findByBuildingId(long buildingId);

    List<NavigationNode> findByFloorId(long floorId);

    long countByFloorId(long floorId);

    /** DATABASE.md Q13. */
    Optional<NavigationNode> findByBuildingIdAndCode(long buildingId, String code);

    /** GraphLoader projection 1: node coordinates with their floor's elevation (ARCHITECTURE §5.3). */
    @Query(value = "select n.id as id, n.x_m as x, n.y_m as y, f.elevation_m as elevation "
            + "from nexus.navigation_nodes n join nexus.floors f on f.id = n.floor_id "
            + "where n.building_id = :buildingId", nativeQuery = true)
    List<NodePosition> findPositionsByBuildingId(@Param("buildingId") long buildingId);

    interface NodePosition {
        Long getId();

        BigDecimal getX();

        BigDecimal getY();

        BigDecimal getElevation();
    }
}
