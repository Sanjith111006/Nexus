package com.nexus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.common.config.RoutingProperties;
import com.nexus.support.IntegrationTest;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class NexusApplicationTest extends IntegrationTest {

    @Autowired
    private RoutingProperties routingProperties;

    @Test
    void loadsDefaultRoutingConfiguration() {
        assertThat(routingProperties.walkingSpeedMetersPerSecond()).isEqualByComparingTo("1.2");
        assertThat(routingProperties.stairsPenaltySeconds()).isEqualByComparingTo(BigDecimal.TEN);
    }

    @Test
    void exposesPublicHealthEndpoint() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void exposesOpenApiDocumentationInTheLocalProfile() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("NEXUS API"));
    }

    @Test
    void migrationsAndSeedLoadTheDemoBuilding() {
        assertThat(jdbcTemplate.queryForObject("select count(*) from nexus.floors where building_id = ?",
                Integer.class, seedBuildingId())).isEqualTo(3);
        assertThat(jdbcTemplate.queryForObject("select count(*) from nexus.navigation_nodes where building_id = ?",
                Integer.class, seedBuildingId())).isBetween(20, 30);
    }
}
