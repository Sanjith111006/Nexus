import { apiRequest } from "./client";
import type { Building, BuildingListResponse } from "./types";

/** API.md §6.2 P1 — buildings sorted by name. */
export async function listBuildings(signal?: AbortSignal): Promise<readonly Building[]> {
  const response = await apiRequest<BuildingListResponse>("/buildings", signal ? { signal } : {});
  return response.items;
}
