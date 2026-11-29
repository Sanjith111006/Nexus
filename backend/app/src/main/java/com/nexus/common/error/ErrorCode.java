package com.nexus.common.error;

import org.springframework.http.HttpStatus;

/** Stable API error codes defined by API.md section 4.3. */
public enum ErrorCode {
    MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "Malformed request"),
    INVALID_PARAMETER(HttpStatus.BAD_REQUEST, "Invalid parameter"),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Unauthenticated"),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid credentials"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Forbidden"),
    CSRF_HEADER_MISSING(HttpStatus.FORBIDDEN, "Request verification failed"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Not found"),
    EMAIL_TAKEN(HttpStatus.CONFLICT, "Email already registered"),
    VERSION_CONFLICT(HttpStatus.CONFLICT, "Version conflict"),
    HAS_DEPENDENTS(HttpStatus.CONFLICT, "Resource has dependents"),
    DUPLICATE(HttpStatus.CONFLICT, "Duplicate resource"),
    VALIDATION_FAILED(HttpStatus.UNPROCESSABLE_ENTITY, "Validation failed"),
    GRAPH_RULE_VIOLATION(HttpStatus.UNPROCESSABLE_ENTITY, "Graph rule violated"),
    INVALID_ROUTE_REQUEST(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid route request"),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "Rate limited"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error"),
    SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Service unavailable");

    private final HttpStatus status;
    private final String title;

    ErrorCode(HttpStatus status, String title) {
        this.status = status;
        this.title = title;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }
}
