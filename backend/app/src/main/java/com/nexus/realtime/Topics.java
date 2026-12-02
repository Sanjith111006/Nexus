package com.nexus.realtime;

import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The only two destinations clients may subscribe to (API.md §7.1). */
public final class Topics {

    private static final Pattern BUILDING_STATUS = Pattern.compile("^/topic/buildings/(\\d{1,18})/status$");
    private static final Pattern ROUTE = Pattern.compile(
            "^/topic/routes/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$");

    private Topics() {
    }

    public static String buildingStatus(long buildingId) {
        return "/topic/buildings/" + buildingId + "/status";
    }

    public static String route(UUID routeId) {
        return "/topic/routes/" + routeId;
    }

    public static boolean isAllowed(String destination) {
        return destination != null
                && (BUILDING_STATUS.matcher(destination).matches() || ROUTE.matcher(destination).matches());
    }

    /** The route ID in a {@code /topic/routes/{uuid}} destination. */
    public static Optional<UUID> routeId(String destination) {
        if (destination == null) {
            return Optional.empty();
        }
        Matcher matcher = ROUTE.matcher(destination);
        return matcher.matches() ? Optional.of(UUID.fromString(matcher.group(1))) : Optional.empty();
    }
}
