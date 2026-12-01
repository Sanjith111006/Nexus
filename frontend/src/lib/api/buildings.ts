import { apiRequest } from "./client";
import type { Building, BuildingListResponse, BuildingMap } from "./types";

/** API.md §6.2 P1 — buildings sorted by name. */
export async function listBuildings(signal?: AbortSignal): Promise<readonly Building[]> {
  const response = await apiRequest<BuildingListResponse>("/buildings", signal ? { signal } : {});
  return response.items;
}

/** API.md §6.2 P2 — everything needed to draw and navigate one building. */
export function getBuildingMap(buildingId: number, signal?: AbortSignal): Promise<BuildingMap> {
  return apiRequest<BuildingMap>(
    `/buildings/${encodeURIComponent(String(buildingId))}/map`,
    signal ? { signal } : {},
  );
}
