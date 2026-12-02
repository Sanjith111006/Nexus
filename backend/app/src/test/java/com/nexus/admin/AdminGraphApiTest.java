package com.nexus.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexus.support.IntegrationTest;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;

/** J5 backend half (SC-8): build a small new floor through the API and route to it. */
class AdminGraphApiTest extends IntegrationTest {

    @Test
    void adminBuildsFloorNodesEdgesAndLocationThatIsRoutable() throws Exception {
        Cookie admin = adminSession();
        String building = create(admin, "/api/admin/buildings", "{\"name\":\"Annex " + System.nanoTime() + "\"}");
        long buildingId = id(building);

        long floorId = id(create(admin, "/api/admin/floors", "{\"buildingId\":" + buildingId
                + ",\"level\":0,\"name\":\"Ground\",\"shortLabel\":\"G\",\"widthMeters\":20,\"depthMeters\":10}"));
        long entrance = id(create(admin, "/api/admin/nodes", "{\"floorId\":" + floorId
                + ",\"code\":\"ANNEX_IN\",\"type\":\"ENTRANCE\",\"x\":0,\"y\":5}"));
        long door = id(create(admin, "/api/admin/nodes", "{\"floorId\":" + floorId
                + ",\"code\":\"ANNEX_DOOR\",\"type\":\"ROOM_DOOR\",\"x\":10,\"y\":5}"));
        create(admin, "/api/admin/edges", "{\"sourceNodeId\":" + entrance + ",\"targetNodeId\":" + door
                + ",\"type\":\"CORRIDOR\",\"label\":\"Annex hall\",\"distanceMeters\":10}");
        create(admin, "/api/admin/locations", "{\"floorId\":" + floorId + ",\"nodeId\":" + door
                + ",\"name\":\"Annex Studio\",\"roomCode\":\"A1\",\"type\":\"ROOM\","
                + "\"rect\":{\"x\":8,\"y\":0,\"width\":4,\"depth\":5}}");

        mockMvc.perform(get("/api/locations/search").param("buildingId", Long.toString(buildingId)).param("q", "studio"))
                .andExpect(jsonPath("$.items[0].nodeId").value((int) door));
        mockMvc.perform(write(post("/api/navigation/route"), "{\"buildingId\":" + buildingId + ",\"sourceNodeId\":"
                        + entrance + ",\"destinationNodeId\":" + door + "}"))
                .andExpect(jsonPath("$.status").value("FOUND"))
                .andExpect(jsonPath("$.distanceMeters").value(10.0));

        mockMvc.perform(get("/api/admin/nodes").param("buildingId", Long.toString(buildingId)).cookie(admin))
                .andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].code").value("ANNEX_DOOR"))
                .andExpect(jsonPath("$.items[1].selectable").value(true));
    }

    @Test
    void enforcesGraphRulesDuplicatesVersionsAndDeleteGuards() throws Exception {
        Cookie admin = adminSession();
        long floor1 = jdbcTemplate.queryForObject(
                "select floor_id from nexus.navigation_nodes where code = 'JCT_F1_01'", Long.class);
        long junction = nodeId("JCT_F1_01");

        mockMvc.perform(write(post("/api/admin/nodes"), "{\"floorId\":" + floor1
                        + ",\"code\":\"OUTSIDE_NODE\",\"type\":\"JUNCTION\",\"x\":61,\"y\":1}").cookie(admin))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("GRAPH_RULE_VIOLATION"))
                .andExpect(jsonPath("$.errors[0].field").value("x"));
        mockMvc.perform(write(post("/api/admin/nodes"), "{\"floorId\":" + floor1
                        + ",\"code\":\"JCT_F1_01\",\"type\":\"JUNCTION\",\"x\":1,\"y\":1}").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE"));
        mockMvc.perform(write(post("/api/admin/edges"), "{\"sourceNodeId\":" + junction + ",\"targetNodeId\":"
                        + nodeId("JCT_F1_02") + ",\"type\":\"CORRIDOR\",\"distanceMeters\":18}").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE"));
        mockMvc.perform(write(post("/api/admin/edges"), "{\"sourceNodeId\":" + junction + ",\"targetNodeId\":"
                        + nodeId("JCT_F1_03") + ",\"type\":\"CORRIDOR\",\"distanceMeters\":5}").cookie(admin))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("distanceMeters"));
        mockMvc.perform(write(post("/api/admin/edges"), "{\"sourceNodeId\":" + junction + ",\"targetNodeId\":"
                        + nodeId("JCT_F1_03") + ",\"type\":\"CORRIDOR\",\"distanceMeters\":36,\"blocked\":true}")
                        .cookie(admin))
                .andExpect(status().isBadRequest());

        mockMvc.perform(write(put("/api/admin/buildings/" + seedBuildingId()),
                        "{\"name\":\"NEXUS Demo Block\",\"version\":999}").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERSION_CONFLICT"));
        mockMvc.perform(delete("/api/admin/nodes/" + junction).header("X-Requested-With", "nexus").cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HAS_DEPENDENTS"))
                .andExpect(jsonPath("$.details.edges").value(3));
        mockMvc.perform(delete("/api/admin/buildings/" + seedBuildingId()).header("X-Requested-With", "nexus")
                        .cookie(admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.details.floors").value(3));
    }

    private String create(Cookie admin, String path, String json) throws Exception {
        return mockMvc.perform(write(post(path), json).cookie(admin))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andReturn().getResponse().getContentAsString();
    }

    private static long id(String json) {
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }
}
