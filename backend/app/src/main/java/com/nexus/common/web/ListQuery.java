package com.nexus.common.web;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Validated {@code limit}/{@code offset}/{@code sort} parameters (API.md §2.3). Admin data is small
 * (tens to hundreds of rows per building), so lists are filtered and paged in memory.
 */
public record ListQuery(int limit, int offset, String sortKey, boolean descending) {

    public static final int DEFAULT_LIMIT = 50;
    public static final int MAX_LIMIT = 500;

    /**
     * @param allowedSorts sort keys accepted by the endpoint, without the {@code -} prefix
     * @param defaultSort sort used when the parameter is absent, optionally prefixed with {@code -}
     */
    public static ListQuery of(
            Integer limit, Integer offset, String sort, List<String> allowedSorts, String defaultSort) {
        int resolvedLimit = limit == null ? DEFAULT_LIMIT : limit;
        int resolvedOffset = offset == null ? 0 : offset;
        if (resolvedLimit < 1 || resolvedLimit > MAX_LIMIT) {
            throw new DomainException(ErrorCode.INVALID_PARAMETER, "limit must be between 1 and " + MAX_LIMIT + ".");
        }
        if (resolvedOffset < 0) {
            throw new DomainException(ErrorCode.INVALID_PARAMETER, "offset must not be negative.");
        }
        String resolvedSort = sort == null || sort.isBlank() ? defaultSort : sort.trim();
        boolean descending = resolvedSort.startsWith("-");
        String key = descending ? resolvedSort.substring(1) : resolvedSort;
        if (!allowedSorts.contains(key)) {
            throw new DomainException(ErrorCode.INVALID_PARAMETER, "sort must be one of " + allowedSorts + ".");
        }
        return new ListQuery(resolvedLimit, resolvedOffset, key, descending);
    }

    /** Sorts with the comparator registered for {@link #sortKey()}, then applies offset and limit. */
    public <T> ListResponse<T> page(List<T> rows, Map<String, Comparator<T>> comparators) {
        Comparator<T> comparator = comparators.get(sortKey);
        if (comparator == null) {
            throw new IllegalStateException("No comparator for sort key " + sortKey);
        }
        List<T> sorted = rows.stream().sorted(descending ? comparator.reversed() : comparator).toList();
        int from = Math.min(offset, sorted.size());
        int to = Math.min(from + limit, sorted.size());
        return new ListResponse<>(sorted.subList(from, to), sorted.size(), limit, offset);
    }
}
