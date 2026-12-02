package com.nexus.navigation.dto;

import com.nexus.routing.model.NavigationPreferences;

/** API.md §6.0 Preferences as sent by clients; every flag defaults to {@code false}. */
public record PreferencesRequest(Boolean wheelchairAccessible, Boolean avoidStairs, Boolean preferElevator) {

    /** Wheelchair mode forces avoid-stairs (API.md §6.0). */
    public static NavigationPreferences toEngine(PreferencesRequest request) {
        if (request == null) {
            return NavigationPreferences.defaults();
        }
        boolean wheelchair = Boolean.TRUE.equals(request.wheelchairAccessible());
        boolean avoidStairs = wheelchair || Boolean.TRUE.equals(request.avoidStairs());
        return new NavigationPreferences(wheelchair, avoidStairs, Boolean.TRUE.equals(request.preferElevator()));
    }
}
