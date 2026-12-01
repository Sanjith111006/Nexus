"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Breakpoints from DESIGN.md §5.2 (keep in sync with `--breakpoint-*` in tokens.css). */
export const MEDIA = {
  md: "(min-width: 768px)",
  lg: "(min-width: 1024px)",
  xl: "(min-width: 1440px)",
} as const;

/**
 * Whether a media query matches. Used where a component must render in exactly one place per
 * layout (e.g. the Navigate planner lives in the side panel or the phone card, not both).
 * Server render and the first client render assume a phone (mobile first).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
