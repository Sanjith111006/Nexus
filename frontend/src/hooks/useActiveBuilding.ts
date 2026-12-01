"use client";

import { listBuildings } from "@/lib/api/buildings";
import type { ApiError } from "@/lib/api/errors";
import type { ResourceStatus } from "./useApiResource";
import { useApiResource } from "./useApiResource";

export interface ActiveBuilding {
  /** From the URL, else the first building (MVP has one). `null` while unknown or none exist. */
  readonly buildingId: number | null;
  /** Status of finding a building when the URL doesn't name one. */
  readonly status: ResourceStatus;
  readonly error: ApiError | null;
  readonly retry: () => void;
  /** True when the building list loaded and is empty. */
  readonly noBuildings: boolean;
}

/** Resolves which building a map page shows when the URL has no `building` parameter. */
export function useActiveBuilding(requested: number | null): ActiveBuilding {
  const list = useApiResource(requested === null ? "buildings" : null, listBuildings);
  if (requested !== null) {
    return {
      buildingId: requested,
      status: "success",
      error: null,
      retry: list.retry,
      noBuildings: false,
    };
  }
  const first = list.data?.[0] ?? null;
  return {
    buildingId: first?.id ?? null,
    status: list.status,
    error: list.error,
    retry: list.retry,
    noBuildings: list.status === "success" && first === null,
  };
}
