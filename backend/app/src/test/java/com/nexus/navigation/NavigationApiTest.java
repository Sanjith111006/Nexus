package com.nexus.navigation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexus.support.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** PRD §12.3 navigation cases through the API on the seed building. */
class NavigationApiTest extends IntegrationTest {

    @Test
    void listsAlgorithmsWithAStarAsDefault() throws Exception {
        mockMvc.perform(get("/api/navigation/algorithms"))
                .andExpect(jsonPath("$.items[0].id").value("ASTAR"))
                .andExpect(jsonPath("$.items[0].default").value(true))
                .andExpect(jsonPath("$.items[1].id").value("DIJKSTRA"));
    }

    @Test
    void crossFloorRouteHasInstructionsTimeFloorsAndHistory() throws Exception { // T2
        Integer historyBefore = jdbcTemplate.queryForObject("select count(*) from nexus.route_history", Integer.class);
        String body = route("ENTRANCE_MAIN", "DOOR_LAB_201", "{}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FOUND"))
                .andExpect(jsonPath("$.routeId").isString())
                .andExpect(jsonPath("$.floorChanges").value(2))
                .andExpect(jsonPath("$.floorIds.length()").value(3))
                .andExpect(jsonPath("$.estimatedTimeSeconds").value(Matchers.greaterThan(0)))
                .andExpect(jsonPath("$.instructions[0].kind").value("START"))
                .andExpect(jsonPath("$.instructions[-1].kind").value("ARRIVE"))
                .andExpect(jsonPath("$.instructions[-1].text").value("Arrive at Robotics Lab (201)"))
                .andReturn().getResponse().getContentAsString();
        List<Integer> nodeIds = JsonPath.read(body, "$.nodeIds");
        List<Integer> edgeIds = JsonPath.read(body, "$.edgeIds");
        assertThat(edgeIds).hasSize(nodeIds.size() - 1);
        Integer historyAfter = jdbcTemplate.queryForObject("select count(*) from nexus.route_history", Integer.class);
        assertThat(historyAfter).isEqualTo(historyBefore + 1);
    }

    @Test
    void sameSourceAndDestinationIsAlreadyThere() throws Exception { // T11
        route("ENTRANCE_MAIN", "ENTRANCE_MAIN", "{}")
                .andExpect(jsonPath("$.status").value("FOUND"))
                .andExpect(jsonPath("$.alreadyAtDestination").value(true))
                .andExpect(jsonPath("$.routeId").value(Matchers.nullValue()))
                .andExpect(jsonPath("$.distanceMeters").value(0.0));
    }

    @Test
    void rejectsUnknownAndUnselectableNodes() throws Exception { // T10
        long building = seedBuildingId();
        mockMvc.perform(write(post("/api/navigation/route"), "{\"buildingId\":" + building
                        + ",\"sourceNodeId\":999999,\"destinationNodeId\":" + nodeId("ENTRANCE_MAIN") + "}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors[0].field").value("sourceNodeId"));
        route("JCT_G_01", "ENTRANCE_MAIN", "{}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_ROUTE_REQUEST"));
        mockMvc.perform(write(post("/api/navigation/route"), "{\"buildingId\":999999,\"sourceNodeId\":1,"
                        + "\"destinationNodeId\":2}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void oneWayEdgeIsOnlyUsedInItsDirection() throws Exception { // T9
        long oneWay = edgeId("JCT_G_02", "JCT_G_03");
        String eastbound = route("ENTRANCE_MAIN", "ENTRANCE_EAST", "{}").andReturn().getResponse().getContentAsString();
        String westbound = route("ENTRANCE_EAST", "ENTRANCE_MAIN", "{}").andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<Integer>>read(eastbound, "$.edgeIds")).contains((int) oneWay);
        assertThat(JsonPath.<List<Integer>>read(westbound, "$.edgeIds")).doesNotContain((int) oneWay);
    }

    @Test
    void blockedCorridorForcesLongerRouteAndBlockedDoorMakesDestinationUnreachable() throws Exception { // T3, T4
        Cookie admin = adminSession();
        long west = edgeId("JCT_G_01", "JCT_G_02");
        long door = edgeId("JCT_G_02", "DOOR_WC_G02");
        double open = JsonPath.read(route("ENTRANCE_MAIN", "DOOR_WC_G02", "{}").andReturn().getResponse()
                .getContentAsString(), "$.distanceMeters");
        try {
            block(admin, west);
            String detour = route("ENTRANCE_MAIN", "DOOR_WC_G02", "{}").andExpect(jsonPath("$.status").value("FOUND"))
                    .andReturn().getResponse().getContentAsString();
            assertThat(JsonPath.<Double>read(detour, "$.distanceMeters")).isGreaterThan(open);
            assertThat(JsonPath.<List<Integer>>read(detour, "$.edgeIds")).doesNotContain((int) west);

            block(admin, door);
            route("ENTRANCE_MAIN", "DOOR_WC_G02", "{}")
                    .andExpect(jsonPath("$.status").value("NO_ROUTE"))
                    .andExpect(jsonPath("$.reason").value("UNREACHABLE"))
                    .andExpect(jsonPath("$.blockedEdgeIds", Matchers.hasItem((int) door)));
        } finally {
            unblock(admin, west);
            unblock(admin, door);
        }
    }

    @Test
    void wheelchairRouteWithElevatorsOutIsNoAccessibleRoute() throws Exception { // T5, T6, T8
        Cookie admin = adminSession();
        long lowerElevator = edgeId("ELEV_A_G", "ELEV_A_F1");
        long upperElevator = edgeId("ELEV_A_F1", "ELEV_A_F2");
        route("ENTRANCE_MAIN", "DOOR_LAB_201", "{\"wheelchairAccessible\":true}")
                .andExpect(jsonPath("$.status").value("FOUND"))
                .andExpect(jsonPath("$.preferences.avoidStairs").value(true));
        try {
            availability(admin, lowerElevator, false);
            availability(admin, upperElevator, false);
            route("ENTRANCE_MAIN", "DOOR_LAB_201", "{\"wheelchairAccessible\":true}")
                    .andExpect(jsonPath("$.status").value("NO_ROUTE"))
                    .andExpect(jsonPath("$.reason").value("NO_ACCESSIBLE_ROUTE"));
            route("ENTRANCE_MAIN", "DOOR_LAB_201", "{}")
                    .andExpect(jsonPath("$.status").value("FOUND"));
        } finally {
            availability(admin, lowerElevator, true);
            availability(admin, upperElevator, true);
        }
    }

    @Test
    void compareReturnsBothAlgorithmsWithEqualDistance() throws Exception { // T13
        mockMvc.perform(write(post("/api/navigation/compare"), "{\"buildingId\":" + seedBuildingId()
                        + ",\"sourceNodeId\":" + nodeId("ENTRANCE_MAIN") + ",\"destinationNodeId\":"
                        + nodeId("DOOR_SEM_203") + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].algorithm").value("ASTAR"))
                .andExpect(jsonPath("$.results[1].algorithm").value("DIJKSTRA"))
                .andExpect(jsonPath("$.sameDistance").value(true))
                .andExpect(jsonPath("$.runs").value(5))
                .andExpect(jsonPath("$.results[0].exploredNodeIds.length()").value(Matchers.greaterThan(0)));
    }

    private ResultActions route(String sourceCode, String destinationCode, String preferences) throws Exception {
        return mockMvc.perform(write(post("/api/navigation/route"), "{\"buildingId\":" + seedBuildingId()
                + ",\"sourceNodeId\":" + nodeId(sourceCode) + ",\"destinationNodeId\":" + nodeId(destinationCode)
                + ",\"preferences\":" + preferences + "}"));
    }

    private void block(Cookie admin, long edgeId) throws Exception {
        mockMvc.perform(write(patch("/api/admin/edges/" + edgeId + "/block"), "{\"reason\":\"Test closure\"}")
                .cookie(admin)).andExpect(status().isOk());
    }

    private void unblock(Cookie admin, long edgeId) throws Exception {
        mockMvc.perform(write(patch("/api/admin/edges/" + edgeId + "/unblock"), "").cookie(admin))
                .andExpect(status().isOk());
    }

    private void availability(Cookie admin, long edgeId, boolean available) throws Exception {
        mockMvc.perform(write(patch("/api/admin/edges/" + edgeId + "/availability"),
                "{\"available\":" + available + "}").cookie(admin)).andExpect(status().isOk());
    }
}
