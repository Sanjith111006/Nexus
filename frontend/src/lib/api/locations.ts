import { apiRequest } from "./client";
import type { LocationType, SearchResponse, SearchResult } from "./types";

/** API.md §4.4: `q` is 1–100 characters after trimming. */
export const SEARCH_QUERY_MAX_LENGTH = 100;
/** API.md §6.2 P3 default page size. */
export const SEARCH_RESULT_LIMIT = 10;

export interface LocationSearchParams {
  readonly buildingId: number;
  readonly q: string;
  readonly type?: LocationType;
  readonly limit?: number;
}

/** API.md §6.2 P3 — ranked search; an empty result is `[]`, not an error. */
export async function searchLocations(
  params: LocationSearchParams,
  signal?: AbortSignal,
): Promise<readonly SearchResult[]> {
  const response = await apiRequest<SearchResponse>("/locations/search", {
    query: {
      buildingId: params.buildingId,
      q: params.q.trim().slice(0, SEARCH_QUERY_MAX_LENGTH),
      type: params.type,
      limit: params.limit ?? SEARCH_RESULT_LIMIT,
    },
    ...(signal ? { signal } : {}),
  });
  return response.items;
}
