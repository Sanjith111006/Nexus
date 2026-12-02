"use client";

import { searchLocations } from "@/lib/api/locations";
import type { SearchResult } from "@/lib/api/types";
import { useApiResource, type ApiResource } from "./useApiResource";
import { useDebouncedValue } from "./useDebouncedValue";

/** DESIGN.md §6.4. */
export const SEARCH_DEBOUNCE_MS = 250;

export interface LocationSearch extends ApiResource<readonly SearchResult[]> {
  /** The trimmed query the current results belong to. */
  readonly query: string;
  /** True while the user is still typing (before the debounce fires). */
  readonly isDebouncing: boolean;
}

/** Debounced P3 search. An empty query stays idle (the combobox shows suggestions instead). */
export function useLocationSearch(buildingId: number | null, rawQuery: string): LocationSearch {
  const query = rawQuery.trim();
  const debounced = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const key = buildingId === null || debounced.length === 0 ? null : `${buildingId}:${debounced}`;
  const resource = useApiResource(key, (signal) =>
    searchLocations({ buildingId: buildingId ?? 0, q: debounced }, signal),
  );
  return { ...resource, query: debounced, isDebouncing: debounced !== query };
}
