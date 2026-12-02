package com.nexus.building;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface BuildingRepository extends JpaRepository<Building, Long> {

    @Query("select b from Building b where lower(b.name) = lower(:name)")
    Optional<Building> findByNameIgnoringCase(@Param("name") String name);
}
