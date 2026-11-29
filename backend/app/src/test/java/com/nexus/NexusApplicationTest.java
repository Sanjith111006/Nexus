package com.nexus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.common.config.RoutingProperties;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest
@ActiveProfiles("local")
@AutoConfigureMockMvc
class NexusApplicationTest {

    private final RoutingProperties routingProperties;
    private final MockMvc mockMvc;

    NexusApplicationTest(@Autowired RoutingProperties routingProperties, @Autowired MockMvc mockMvc) {
        this.routingProperties = routingProperties;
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
}
