package com.nexus.common.web;

import java.util.List;

/** API.md §2.3 list envelope used by admin lists and obstacle history. */
public record ListResponse<T>(List<T> items, long total, int limit, int offset) {

    public ListResponse {
        items = List.copyOf(items);
    }
}
