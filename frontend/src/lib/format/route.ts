import { formatDistanceSpoken } from "./distance";
import { formatFloorChanges } from "./floor";
import { formatDurationSpoken } from "./time";

export interface RouteAnnouncementInput {
  readonly distanceMeters: number;
  readonly estimatedTimeSeconds: number;
  readonly floorChanges: number;
}

/**
 * Polite live-region text when a route arrives (DESIGN.md §11.4):
 * "Route found: 42 metres, about 1 minute, 1 floor change".
 */
export function formatRouteAnnouncement(route: RouteAnnouncementInput): string {
  const parts = [
    formatDistanceSpoken(route.distanceMeters),
    formatDurationSpoken(route.estimatedTimeSeconds),
    formatFloorChanges(route.floorChanges).toLowerCase(),
  ];
  return `Route found: ${parts.join(", ")}`;
}
