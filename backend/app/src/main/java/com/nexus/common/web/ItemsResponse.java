package com.nexus.common.web;

import java.util.List;

/** {@code { "items": [...] }} for unpaginated public lists (API.md P1, P3, N1). */
public record ItemsResponse<T>(List<T> items) {

    public ItemsResponse {
        items = List.copyOf(items);
    }
}
