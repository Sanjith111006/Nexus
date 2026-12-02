package com.nexus.common.error;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nexus.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@Import(ErrorResponseTest.ThrowingController.class)
class ErrorResponseTest extends IntegrationTest {

    private static final String REQUEST_ID = "d982e0d7-5d3c-48af-b620-0f275776ed32";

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

    @Test
    void rejectsStateChangingRequestsWithoutTheCsrfHeader() throws Exception {
        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_HEADER_MISSING"));
    }

    @Test
    void rejectsUnknownFieldsAsMalformed() throws Exception {
        mockMvc.perform(write(post("/api/navigation/compare"), "{\"buildingId\":1,\"unexpected\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void rejectsBodiesOverSixtyFourKilobytes() throws Exception {
        String large = "{\"name\":\"" + "x".repeat(70_000) + "\"}";
        mockMvc.perform(post("/api/auth/register").header("X-Requested-With", "nexus")
                        .contentType(MediaType.APPLICATION_JSON).content(large))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void unknownApiPathIsNotFound() throws Exception {
        mockMvc.perform(get("/api/buildings/1/unknown")).andExpect(status().isNotFound());
    }

    @RestController
    static class ThrowingController {

        @GetMapping("/api/navigation/test-error")
        ResponseEntity<Void> throwNotFound() {
            throw new DomainException(ErrorCode.NOT_FOUND, "The requested route does not exist.");
        }
    }
}
