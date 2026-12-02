package com.nexus.building;

import com.nexus.building.dto.SearchResultResponse;
import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.text.Text;
import com.nexus.common.web.ItemsResponse;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** P3 (public). Empty results are {@code 200} with no items. */
@RestController
@RequestMapping("/api/locations")
public class LocationSearchController {

    private final LocationService locationService;

    public LocationSearchController(LocationService locationService) {
        this.locationService = locationService;
    }

    @GetMapping("/search")
    ItemsResponse<SearchResultResponse> search(
            @RequestParam long buildingId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) LocationType type,
            @RequestParam(required = false) Integer limit) {
        String query = Text.trimToNull(q);
        if (query == null && type == null) {
            throw invalid("q", "Enter a search term or choose a type.");
        }
        if (query != null && query.length() > LocationService.SEARCH_QUERY_MAX_LENGTH) {
            throw invalid("q", "Must be at most " + LocationService.SEARCH_QUERY_MAX_LENGTH + " characters.");
        }
        int resolvedLimit = limit == null ? LocationService.SEARCH_DEFAULT_LIMIT : limit;
        if (resolvedLimit < 1 || resolvedLimit > LocationService.SEARCH_MAX_LIMIT) {
            throw new DomainException(ErrorCode.INVALID_PARAMETER,
                    "limit must be between 1 and " + LocationService.SEARCH_MAX_LIMIT + ".");
        }
        return new ItemsResponse<>(locationService.search(buildingId, query, type, resolvedLimit));
    }

    private static DomainException invalid(String field, String message) {
        return new DomainException(ErrorCode.VALIDATION_FAILED, message, List.of(new FieldError(field, message)), Map.of());
    }
}
