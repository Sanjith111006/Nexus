/**
 * Floor labels (DESIGN.md §6.2, §13). Floors carry their own `shortLabel` and `name`
 * (API.md §6.0), so labels always come from data — never derived from `level` alone.
 */

export interface FloorLabelSource {
  readonly shortLabel: string;
  readonly name: string;
}

/** Text inside a floor badge: "G", "1", "B1". */
export function floorBadgeText(floor: FloorLabelSource): string {
  return floor.shortLabel;
}

/** Full label next to a badge where space allows: "1 — Labs". */
export function floorFullLabel(floor: FloorLabelSource): string {
  return floor.name === floor.shortLabel ? floor.name : `${floor.shortLabel} — ${floor.name}`;
}

/** "No floor changes", "1 floor change", "3 floor changes". */
export function formatFloorChanges(count: number): string {
  if (!Number.isFinite(count) || count <= 0) {
    return "No floor changes";
  }
  return count === 1 ? "1 floor change" : `${count} floor changes`;
}
