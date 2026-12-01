/**
 * "Recent" places for the search combobox (DESIGN.md §6.4) — this browser session only, stored
 * as location IDs per building. No history is kept across sessions (PRD NFR-PRV).
 */
const STORAGE_KEY = "nexus.recentPlaces";
export const MAX_RECENT_PLACES = 5;

type RecentByBuilding = Record<string, number[]>;

function read(): RecentByBuilding {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw === null ? {} : JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as RecentByBuilding) : {};
  } catch {
    return {};
  }
}

export function readRecentPlaces(buildingId: number): readonly number[] {
  const ids = read()[String(buildingId)];
  return Array.isArray(ids) ? ids.filter((id) => Number.isSafeInteger(id)) : [];
}

export function rememberRecentPlace(buildingId: number, locationId: number): void {
  try {
    const all = read();
    const current = readRecentPlaces(buildingId).filter((id) => id !== locationId);
    all[String(buildingId)] = [locationId, ...current].slice(0, MAX_RECENT_PLACES);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable: recents are a convenience only.
  }
}
