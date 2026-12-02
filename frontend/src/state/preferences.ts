import type { Preferences } from "@/lib/api/types";

/** API.md §6.0 defaults. */
export const DEFAULT_PREFERENCES: Preferences = {
  wheelchairAccessible: false,
  avoidStairs: false,
  preferElevator: false,
};

/** PRD FR-ACC-05: wheelchair accessible always includes avoid stairs. */
export function isAvoidStairsLocked(preferences: Preferences): boolean {
  return preferences.wheelchairAccessible;
}

/** What is sent with a route request and shown as applied. */
export function effectivePreferences(preferences: Preferences): Preferences {
  return {
    ...preferences,
    avoidStairs: preferences.avoidStairs || preferences.wheelchairAccessible,
  };
}

export function hasAnyPreference(preferences: Preferences): boolean {
  return preferences.wheelchairAccessible || preferences.avoidStairs || preferences.preferElevator;
}

/** Session-only storage for preferences (PRD FR-ACC-06; ARCHITECTURE.md §4.2). */
const STORAGE_KEY = "nexus.preferences";

function isPreferences(value: unknown): value is Preferences {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.wheelchairAccessible === "boolean" &&
    typeof record.avoidStairs === "boolean" &&
    typeof record.preferElevator === "boolean"
  );
}

export function readSessionPreferences(): Preferences | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isPreferences(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSessionPreferences(preferences: Preferences): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Storage can be unavailable (private mode); preferences still live in the URL.
  }
}
