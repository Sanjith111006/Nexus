package com.nexus.common.text;

/** Trimming helpers for request DTOs (API.md §2.1: strings are trimmed; a blank optional is null). */
public final class Text {

    private Text() {
    }

    /** Trims a required value; a blank result is left for {@code @NotBlank} to reject. */
    public static String trim(String value) {
        return value == null ? null : value.trim();
    }

    /** Trims an optional value and turns a blank result into {@code null}. */
    public static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
