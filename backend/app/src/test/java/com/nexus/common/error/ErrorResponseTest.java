package com.nexus.common.error;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Import(ErrorResponseTest.ThrowingController.class)
class ErrorResponseTest {

    private static final String REQUEST_ID = "d982e0d7-5d3c-48af-b620-0f275776ed32";

    private final MockMvc mockMvc;

    ErrorResponseTest(@Autowired MockMvc mockMvc) {
        this.mockMvc = mockMvc;
    }

    @DynamicPropertySource
    static void nexusProperties(DynamicPropertyRegistry registry) {
        registry.add("nexus.database.url", () -> "jdbc:postgresql://localhost:5432/nexus");
        registry.add("nexus.database.username", () -> "nexus_app");
        registry.add("nexus.database.password", () -> "test-password-123");
        registry.add("nexus.security.jwt-secret", () -> "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=");
        registry.add("nexus.security.allowed-origins", () -> "http://localhost:3000");
    }

    @Test
    void mapsDomainExceptionsToDocumentedProblemDetails() throws Exception {
        mockMvc.perform(get("/api/navigation/test-error").header("X-Request-Id", REQUEST_ID))
                .andExpect(status().isNotFound())
                .andExpect(header().string("X-Request-Id", REQUEST_ID))
                .andExpect(jsonPath("$.type").value("https://nexus.app/problems/not-found"))
                .andExpect(jsonPath("$.title").value("Not found"))
                .andExpect(jsonPath("$.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.requestId").value(REQUEST_ID));
    }

    @RestController
    static class ThrowingController {

        @GetMapping("/api/navigation/test-error")
        ResponseEntity<Void> throwNotFound() {
            throw new DomainException(ErrorCode.NOT_FOUND, "The requested route does not exist.");
        }
    }
}
