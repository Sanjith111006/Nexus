package com.nexus.navigation;

/** Supported routing algorithms (PRD FR-NAV-02; default A*). Values match {@code route_history.algorithm}. */
public enum Algorithm {
    ASTAR("A*", true),
    DIJKSTRA("Dijkstra", false);

    private final String displayName;
    private final boolean isDefault;

    Algorithm(String displayName, boolean isDefault) {
        this.displayName = displayName;
        this.isDefault = isDefault;
    }

    public String displayName() {
        return displayName;
    }

    public boolean isDefault() {
        return isDefault;
    }
}
