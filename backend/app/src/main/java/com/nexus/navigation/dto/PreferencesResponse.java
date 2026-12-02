package com.nexus.navigation.dto;

import com.nexus.routing.model.NavigationPreferences;

/** API.md §6.0 Preferences as applied (e.g. {@code avoidStairs} forced on in wheelchair mode). */
public record PreferencesResponse(boolean wheelchairAccessible, boolean avoidStairs, boolean preferElevator) {

    public static PreferencesResponse from(NavigationPreferences preferences) {
        return new PreferencesResponse(preferences.wheelchairAccessible(), preferences.avoidsStairs(),
                preferences.preferElevator());
    }
}
