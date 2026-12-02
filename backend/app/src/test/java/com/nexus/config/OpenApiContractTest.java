package com.nexus.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexus.support.IntegrationTest;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/**
 * ARCHITECTURE §15.2 / IMPLEMENTATION_PLAN T2.5: the committed {@code docs/openapi.json} must equal
 * the spec the code generates. Regenerate with {@code mvn verify -Dnexus.openapi.write=true}.
 */
class OpenApiContractTest extends IntegrationTest {

    private static final Path SPEC = Path.of("..", "..", "docs", "openapi.json");

    @Test
    void committedSpecMatchesTheCode() throws Exception {
        String generated = mockMvc.perform(get("/v3/api-docs")).andReturn().getResponse().getContentAsString();
        ObjectMapper mapper = new ObjectMapper();
        JsonNode actual = mapper.readTree(generated);
        if (Boolean.getBoolean("nexus.openapi.write")) {
            Files.writeString(SPEC, mapper.writerWithDefaultPrettyPrinter().writeValueAsString(actual) + "\n");
        }
        assertThat(Files.exists(SPEC)).as("docs/openapi.json is committed").isTrue();
        assertThat(mapper.readTree(Files.readString(SPEC)))
                .as("docs/openapi.json is out of date; run mvn verify -Dnexus.openapi.write=true")
                .isEqualTo(actual);
    }
}
