package com.nexus.common.error;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;

import com.nexus.common.web.RequestIdFilter;

/** Builds API.md-compliant RFC 9457 responses without exposing implementation details. */
@Component
public class ApiProblemFactory {

    private static final String PROBLEM_BASE_URI = "https://nexus.app/problems/";
    private static final String GENERIC_INTERNAL_ERROR = "An unexpected error occurred. Please try again.";

    public ProblemDetail create(HttpServletRequest request, ErrorCode code, String detail) {
        return create(request, code, detail, List.of(), Map.of());
    }

    public ProblemDetail create(
            HttpServletRequest request,
            ErrorCode code,
            String detail,
            List<FieldError> errors,
            Map<String, Object> details) {
        String safeDetail = code == ErrorCode.INTERNAL_ERROR ? GENERIC_INTERNAL_ERROR : detail;
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(code.status(), safeDetail);
        problem.setType(URI.create(PROBLEM_BASE_URI + toKebabCase(code.name())));
        problem.setTitle(code.title());
        problem.setProperty("code", code.name());
        problem.setProperty("requestId", RequestIdFilter.getRequestId(request));
        if (!errors.isEmpty()) {
            problem.setProperty("errors", errors);
        }
        if (!details.isEmpty()) {
            problem.setProperty("details", details);
        }
        return problem;
    }

    private String toKebabCase(String value) {
        return value.toLowerCase().replace('_', '-');
    }
}
