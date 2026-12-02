package com.nexus.realtime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexus.support.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.lang.reflect.Type;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import java.nio.charset.StandardCharsets;
import org.springframework.messaging.converter.SimpleMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

/**
 * J3 backend: a client subscribed to its route receives the edge status and a new route within
 * 3 s of an admin blocking a corridor on it (PRD NFR-PERF-05), or NO_ROUTE when no alternative exists.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class RerouteWebSocketTest extends IntegrationTest {

    @LocalServerPort
    private int port;

    private final BlockingQueue<String> statusMessages = new LinkedBlockingQueue<>();
    private final BlockingQueue<String> routeMessages = new LinkedBlockingQueue<>();
    private StompSession session;
    private final List<Long> blockedEdges = new java.util.ArrayList<>();
    private Cookie admin;

    @AfterEach
    void unblockEdges() throws Exception {
        for (long edge : blockedEdges) {
            mockMvc.perform(write(patch("/api/admin/edges/" + edge + "/unblock"), "").cookie(admin));
        }
        if (session != null) {
            session.disconnect();
        }
    }

    @Test
    void blockingAnEdgeOnAnActiveRoutePushesStatusAndNewRoute() throws Exception {
        admin = adminSession();
        String route = requestRoute("ENTRANCE_MAIN", "DOOR_LAB_101");
        String routeId = JsonPath.read(route, "$.routeId");
        List<Integer> edgeIds = JsonPath.read(route, "$.edgeIds");
        connectAndSubscribe(routeId);

        long closed = edgeIds.get(1).longValue();
        block(closed).andExpect(jsonPath("$.affectedRouteCount").value(1));

        String status = statusMessages.poll(3, TimeUnit.SECONDS);
        assertThat(status).contains("\"type\":\"EDGE_STATUS_CHANGED\"", "\"edgeId\":" + closed, "\"blocked\":true");
        String update = routeMessages.poll(3, TimeUnit.SECONDS);
        assertThat(update).isNotNull().contains("\"type\":\"REROUTED\"", "\"causeEdgeId\":" + closed);
        String newRouteId = JsonPath.read(update, "$.route.routeId");
        assertThat(newRouteId).isNotEqualTo(routeId);
        assertThat(JsonPath.<List<Integer>>read(update, "$.route.edgeIds")).doesNotContain((int) closed);
    }

    @Test
    void blockingTheOnlyWayInPushesNoRoute() throws Exception {
        admin = adminSession();
        String route = requestRoute("ENTRANCE_MAIN", "DOOR_WC_G02");
        connectAndSubscribe(JsonPath.read(route, "$.routeId"));

        long door = edgeId("JCT_G_02", "DOOR_WC_G02");
        block(door).andExpect(status().isOk());

        String update = routeMessages.poll(3, TimeUnit.SECONDS);
        assertThat(update).isNotNull().contains("\"type\":\"NO_ROUTE\"", "\"reason\":\"UNREACHABLE\"",
                "\"causeLabel\":\"Restroom G02 door\"");
        mockMvc.perform(get("/api/admin/closures").param("buildingId", Long.toString(seedBuildingId())).cookie(admin))
                .andExpect(jsonPath("$.blockedEdges[0].reason").value("Test closure"))
                .andExpect(jsonPath("$.blockedEdges[0].blockedBy.name").value("Administrator"));
    }

    private String requestRoute(String sourceCode, String destinationCode) throws Exception {
        return mockMvc.perform(write(post("/api/navigation/route"), "{\"buildingId\":" + seedBuildingId()
                        + ",\"sourceNodeId\":" + nodeId(sourceCode) + ",\"destinationNodeId\":"
                        + nodeId(destinationCode) + "}"))
                .andExpect(jsonPath("$.status").value("FOUND"))
                .andReturn().getResponse().getContentAsString();
    }

    private org.springframework.test.web.servlet.ResultActions block(long edgeId) throws Exception {
        blockedEdges.add(edgeId);
        return mockMvc.perform(write(patch("/api/admin/edges/" + edgeId + "/block"), "{\"reason\":\"Test closure\"}")
                .cookie(admin));
    }

    private void connectAndSubscribe(String routeId) throws Exception {
        WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new SimpleMessageConverter());
        WebSocketHttpHeaders headers = new WebSocketHttpHeaders();
        headers.setOrigin("http://localhost:3000");
        session = client.connectAsync("ws://localhost:" + port + "/ws", headers, new StompSessionHandlerAdapter() { })
                .get(5, TimeUnit.SECONDS);
        session.subscribe(Topics.buildingStatus(seedBuildingId()), collectInto(statusMessages));
        session.subscribe("/topic/routes/" + routeId, collectInto(routeMessages));
        // Let the broker register both subscriptions before the closure happens.
        Thread.sleep(300);
    }

    private static StompFrameHandler collectInto(BlockingQueue<String> queue) {
        return new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return byte[].class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                queue.add(new String((byte[]) payload, StandardCharsets.UTF_8));
            }
        };
    }
}
