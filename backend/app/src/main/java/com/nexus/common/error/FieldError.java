package com.nexus.common.error;

/** A field-level validation error exposed in an API Problem Details response. */
public record FieldError(String field, String message) {}
