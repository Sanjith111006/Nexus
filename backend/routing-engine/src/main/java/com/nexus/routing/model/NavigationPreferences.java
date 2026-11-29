package com.nexus.routing.model;

/** Route constraints selected for one search. Wheelchair mode always excludes stairs. */
public record NavigationPreferences(boolean wheelchairAccessible, boolean avoidStairs, boolean preferElevator) {
    public boolean avoidsStairs() {
        return wheelchairAccessible || avoidStairs;
    }

    public static NavigationPreferences defaults() {
        return new NavigationPreferences(false, false, false);
    }
}
