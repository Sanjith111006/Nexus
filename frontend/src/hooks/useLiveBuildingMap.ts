"use client";

import { useMemo, useState } from "react";
import type { BuildingMap } from "@/lib/api/types";
import type { ApiResource } from "./useApiResource";
import { useBuildingMap } from "./useBuildingMap";
import { useBuildingStatusUpdates, useOnRealtimeReconnect } from "./useRealtime";

interface EdgePatch {
  readonly blocked: boolean;
  readonly available: boolean;
  readonly blockedReason: string | null;
  readonly sentAt: string;
}

/** Applies status events newer than the payload (API.md P2 `generatedAt`). */
export function applyEdgePatches(
  map: BuildingMap,
  patches: ReadonlyMap<number, EdgePatch>,
): BuildingMap {
  const generatedAt = Date.parse(map.generatedAt);
  let changed = false;
  const edges = map.edges.map((edge) => {
    const patch = patches.get(edge.id);
    if (!patch || !(Date.parse(patch.sentAt) > generatedAt)) return edge;
    changed = true;
    return {
      ...edge,
      blocked: patch.blocked,
      available: patch.available,
      blockedReason: patch.blockedReason,
    };
  });
  return changed ? { ...map, edges } : map;
}

/**
 * The building map kept live (IMPLEMENTATION_PLAN T17.3): `EDGE_STATUS_CHANGED` patches edges in
 * memory, `GRAPH_CHANGED` and reconnects re-fetch `/map` (ARCHITECTURE.md §4.2, §4.4).
 */
export function useLiveBuildingMap(buildingId: number | null): ApiResource<BuildingMap> {
  const map = useBuildingMap(buildingId);
  const [patches, setPatches] = useState<ReadonlyMap<number, EdgePatch>>(new Map());

  useBuildingStatusUpdates(buildingId, (message) => {
    if (message.type === "GRAPH_CHANGED") {
      map.retry();
      return;
    }
    setPatches((current) => {
      const next = new Map(current);
      next.set(message.edgeId, {
        blocked: message.blocked,
        available: message.available,
        blockedReason: message.blockedReason,
        sentAt: message.sentAt,
      });
      return next;
    });
  });
  useOnRealtimeReconnect(map.retry);

  const data = useMemo(
    () => (map.data ? applyEdgePatches(map.data, patches) : null),
    [map.data, patches],
  );
  return { ...map, data };
}
