package com.nexus.building;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.support.IntegrationTest;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;

class PublicReadApiTest extends IntegrationTest {

    @Test
    void listsBuildingsWithNoStoreCaching() throws Exception {
        mockMvc.perform(get("/api/buildings"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.items[?(@.name == 'NEXUS Demo Block')]").exists());
    }

    @Test
    void mapContainsTheWholeSeedBuildingOrderedByLevel() throws Exception {
        mockMvc.perform(get("/api/buildings/" + seedBuildingId() + "/map"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.building.name").value("NEXUS Demo Block"))
                .andExpect(jsonPath("$.floors.length()").value(3))
                .andExpect(jsonPath("$.floors[0].shortLabel").value("G"))
                .andExpect(jsonPath("$.floors[2].elevationMeters").value(8.0))
                .andExpect(jsonPath("$.nodes.length()").value(Matchers.greaterThanOrEqualTo(20)))
                .andExpect(jsonPath("$.edges[0].blockedReason").hasJsonPath())
                .andExpect(jsonPath("$.locations.length()").value(Matchers.greaterThanOrEqualTo(10)))
                .andExpect(jsonPath("$.locations[0].rect.width").exists())
                .andExpect(jsonPath("$.generatedAt").value(Matchers.endsWith("Z")));
    }

    @Test
    void unknownBuildingIsNotFound() throws Exception {
        mockMvc.perform(get("/api/buildings/999999/map"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void searchRanksExactRoomCodeFirst() throws Exception {
        mockMvc.perform(get("/api/locations/search").param("buildingId", Long.toString(seedBuildingId()))
                        .param("q", "201"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].roomCode").value("201"))
                .andExpect(jsonPath("$.items[0].floorShortLabel").value("2"));
    }

    @Test
    void searchRanksNamePrefixBeforeContains() throws Exception {
        mockMvc.perform(get("/api/locations/search").param("buildingId", Long.toString(seedBuildingId()))
                        .param("q", "lab"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].name").value("Computer Networks Lab"))
                .andExpect(jsonPath("$.items.length()").value(3));
    }

    @Test
    void searchFiltersByTypeAndReturnsEmptyItemsWhenNothingMatches() throws Exception {
        String building = Long.toString(seedBuildingId());
        mockMvc.perform(get("/api/locations/search").param("buildingId", building).param("type", "RESTROOM"))
                .andExpect(jsonPath("$.items.length()").value(2));
        mockMvc.perform(get("/api/locations/search").param("buildingId", building).param("q", "zzz-none"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void searchValidatesParameters() throws Exception {
        String building = Long.toString(seedBuildingId());
        mockMvc.perform(get("/api/locations/search").param("buildingId", building).param("q", "   "))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mockMvc.perform(get("/api/locations/search").param("buildingId", building).param("q", "lab").param("limit", "21"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PARAMETER"));
        mockMvc.perform(get("/api/locations/search").param("buildingId", "999999").param("q", "lab"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/locations/search").param("q", "lab"))
                .andExpect(status().isBadRequest());
    }
}
