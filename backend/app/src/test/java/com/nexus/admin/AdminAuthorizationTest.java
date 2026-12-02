package com.nexus.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.support.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** PRD SC-10 / API.md §8: every admin endpoint is 401 for guests and 403 for USER. */
class AdminAuthorizationTest extends IntegrationTest {

    static Stream<Arguments> adminEndpoints() {
        return Stream.of(
                Arguments.of("GET", "/api/admin/buildings"),
                Arguments.of("POST", "/api/admin/buildings"),
                Arguments.of("PUT", "/api/admin/buildings/1"),
                Arguments.of("DELETE", "/api/admin/buildings/1"),
                Arguments.of("GET", "/api/admin/floors?buildingId=1"),
                Arguments.of("POST", "/api/admin/floors"),
                Arguments.of("PUT", "/api/admin/floors/1"),
                Arguments.of("DELETE", "/api/admin/floors/1"),
                Arguments.of("GET", "/api/admin/locations?buildingId=1"),
                Arguments.of("POST", "/api/admin/locations"),
                Arguments.of("PUT", "/api/admin/locations/1"),
                Arguments.of("DELETE", "/api/admin/locations/1"),
                Arguments.of("GET", "/api/admin/nodes?buildingId=1"),
                Arguments.of("POST", "/api/admin/nodes"),
                Arguments.of("PUT", "/api/admin/nodes/1"),
                Arguments.of("DELETE", "/api/admin/nodes/1"),
                Arguments.of("GET", "/api/admin/edges?buildingId=1"),
                Arguments.of("POST", "/api/admin/edges"),
                Arguments.of("PUT", "/api/admin/edges/1"),
                Arguments.of("DELETE", "/api/admin/edges/1"),
                Arguments.of("PATCH", "/api/admin/edges/1/block"),
                Arguments.of("PATCH", "/api/admin/edges/1/unblock"),
                Arguments.of("PATCH", "/api/admin/edges/1/availability"),
                Arguments.of("GET", "/api/admin/closures?buildingId=1"),
                Arguments.of("GET", "/api/admin/obstacles?buildingId=1"));
    }

    @ParameterizedTest(name = "{0} {1}")
    @MethodSource("adminEndpoints")
    void guestIsUnauthenticated(String method, String path) throws Exception {
        mockMvc.perform(adminRequest(method, path))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @ParameterizedTest(name = "{0} {1}")
    @MethodSource("adminEndpoints")
    void userIsForbidden(String method, String path) throws Exception {
        Cookie session = userSession();
        mockMvc.perform(adminRequest(method, path).cookie(session))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    private static MockHttpServletRequestBuilder adminRequest(String method, String path) {
        return request(HttpMethod.valueOf(method), path)
                .header("X-Requested-With", "nexus")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}");
    }
}
