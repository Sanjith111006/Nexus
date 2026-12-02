"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Preferences } from "@/lib/api/types";
import {
  buildNavigateQuery,
  parseNavigateParams,
  sameEndpoint,
  type NavigateParams,
} from "./navigateParams";
import {
  DEFAULT_PREFERENCES,
  readSessionPreferences,
  writeSessionPreferences,
} from "./preferences";

/**
 * The route-planning session shared by the Navigate and Algorithms pages
 * (ARCHITECTURE.md §4.2): building, From, To, floor, preferences, algorithm and view live in
 * the URL so links can be shared and reloads restore the page. Preferences also persist for the
 * browser session (PRD FR-ACC-06) — never across sessions.
 */
export interface NavigateSession extends Omit<NavigateParams, "preferences"> {
  /** URL preferences, else this session's last choice, else the defaults. */
  readonly preferences: Preferences;
  /** Applies a change by replacing the URL (no history entry per keystroke-level change). */
  readonly update: (patch: Partial<Omit<NavigateParams, "preferences">>) => void;
  readonly setPreferences: (preferences: Preferences) => void;
  readonly swapEndpoints: () => void;
}

const NavigateSessionContext = createContext<NavigateSession | null>(null);

export function useNavigateSessionState(): NavigateSession {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useMemo(() => parseNavigateParams(searchParams), [searchParams]);
  // Read once when the page opens; later changes are written to both the URL and storage.
  const [sessionPreferences] = useState(() => readSessionPreferences());
  const preferences = params.preferences ?? sessionPreferences ?? DEFAULT_PREFERENCES;

  const navigate = useCallback(
    (next: NavigateParams) => {
      const query = buildNavigateQuery(next);
      router.replace(query.length > 0 ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  const update = useCallback<NavigateSession["update"]>(
    (patch) => {
      const next: NavigateParams = { ...params, preferences, ...patch };
      // FR-NAV: the same place can't be both start and destination.
      if (patch.from !== undefined && sameEndpoint(next.from, next.to)) {
        navigate({ ...next, to: null });
        return;
      }
      if (patch.to !== undefined && sameEndpoint(next.from, next.to)) {
        navigate({ ...next, from: null });
        return;
      }
      navigate(next);
    },
    [params, preferences, navigate],
  );

  const setPreferences = useCallback(
    (nextPreferences: Preferences) => {
      writeSessionPreferences(nextPreferences);
      navigate({ ...params, preferences: nextPreferences });
    },
    [params, navigate],
  );

  const swapEndpoints = useCallback(() => {
    navigate({ ...params, preferences, from: params.to, to: params.from });
  }, [params, preferences, navigate]);

  return useMemo(
    () => ({ ...params, preferences, update, setPreferences, swapEndpoints }),
    [params, preferences, update, setPreferences, swapEndpoints],
  );
}

export function NavigateSessionProvider({ children }: { readonly children: ReactNode }) {
  const session = useNavigateSessionState();
  return (
    <NavigateSessionContext.Provider value={session}>{children}</NavigateSessionContext.Provider>
  );
}

export function useNavigateSession(): NavigateSession {
  const value = useContext(NavigateSessionContext);
  if (value === null) {
    throw new Error("useNavigateSession must be used inside NavigateSessionProvider");
  }
  return value;
}
