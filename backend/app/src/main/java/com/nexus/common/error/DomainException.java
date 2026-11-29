package com.nexus.common.error;

import java.util.List;
import java.util.Map;

/** Base exception for expected domain failures that have a documented API error code. */
public class DomainException extends RuntimeException {

    private final ErrorCode code;
    private final List<FieldError> errors;
    private final Map<String, Object> details;

    public DomainException(ErrorCode code, String detail) {
        this(code, detail, List.of(), Map.of());
    }

    public DomainException(
            ErrorCode code, String detail, List<FieldError> errors, Map<String, Object> details) {
        super(detail);
        this.code = code;
        this.errors = List.copyOf(errors);
        this.details = Map.copyOf(details);
    }

    public ErrorCode code() {
        return code;
    }

    public List<FieldError> errors() {
        return errors;
    }

    public Map<String, Object> details() {
        return details;
    }
}
