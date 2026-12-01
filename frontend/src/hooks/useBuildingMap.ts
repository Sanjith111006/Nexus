"use client";

import { getBuildingMap } from "@/lib/api/buildings";
import type { BuildingMap } from "@/lib/api/types";
import { useApiResource, type ApiResource } from "./useApiResource";

/** The `/map` payload for one building (ARCHITECTURE.md §4.2), fetched once per building. */
export function useBuildingMap(buildingId: number | null): ApiResource<BuildingMap> {
  return useApiResource(buildingId === null ? null : `map:${buildingId}`, (signal) =>
    getBuildingMap(buildingId ?? 0, signal),
  );
}
