package com.nexus.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.support.IntegrationTest;
import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

class AuthApiTest extends IntegrationTest {

    @Test
    void registerCreatesUserAndSetsSessionCookie() throws Exception {
        String email = "new-" + UUID.randomUUID() + "@example.test";
        MockHttpServletResponse response = mockMvc.perform(write(post("/api/auth/register"),
                        "{\"name\":\" New Person \",\"email\":\"" + email + "\",\"password\":\"test-password-1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("New Person"))
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn().getResponse();
        String cookie = response.getHeader("Set-Cookie");
        assertThat(cookie).contains("nexus_session=", "HttpOnly", "SameSite=Lax", "Path=/api", "Max-Age=28800");

        mockMvc.perform(get("/api/auth/me").cookie(response.getCookie("nexus_session")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void registerRejectsRoleFieldDuplicateEmailAndShortPassword() throws Exception {
        mockMvc.perform(write(post("/api/auth/register"),
                        "{\"name\":\"X\",\"email\":\"x@example.test\",\"password\":\"test-password-1\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(write(post("/api/auth/register"),
                        "{\"name\":\"X\",\"email\":\"ADMIN@example.test\",\"password\":\"test-password-1\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
        mockMvc.perform(write(post("/api/auth/register"),
                        "{\"name\":\"X\",\"email\":\"short@example.test\",\"password\":\"short\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("password"));
    }

    @Test
    void loginFailsUniformlyAndLocksTheAccountAfterFiveFailures() throws Exception {
        String email = "lock-" + UUID.randomUUID() + "@example.test";
        mockMvc.perform(write(post("/api/auth/register"),
                "{\"name\":\"Lock\",\"email\":\"" + email + "\",\"password\":\"test-password-1\"}"));
        mockMvc.perform(write(post("/api/auth/login"), "{\"email\":\"nobody@example.test\",\"password\":\"whatever-1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        for (int attempt = 0; attempt < 5; attempt++) {
            mockMvc.perform(write(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"wrong-pass\"}"))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(write(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"test-password-1\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    void meRequiresSessionAndLogoutClearsCookie() throws Exception {
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        mockMvc.perform(post("/api/auth/logout").header("X-Requested-With", "nexus"))
                .andExpect(status().isNoContent())
                .andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.containsString("Max-Age=0")));
    }

    @Test
    void invalidCookieOnPublicEndpointIsTreatedAsGuestAndCleared() throws Exception {
        mockMvc.perform(get("/api/buildings").cookie(new Cookie("nexus_session", "not-a-token")))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.containsString("Max-Age=0")));
        mockMvc.perform(get("/api/auth/me").cookie(new Cookie("nexus_session", "not-a-token")))
                .andExpect(status().isUnauthorized());
    }
}
