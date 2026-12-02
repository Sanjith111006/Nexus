"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { realtime, type RealtimeStatus } from "@/lib/realtime/connection";
import {
  buildingStatusTopic,
  parseBuildingStatusMessage,
  parseRouteUpdateMessage,
  routeTopic,
  type BuildingStatusMessage,
  type RouteUpdateMessage,
} from "@/lib/realtime/types";

/** Connection state for the Live indicator (DESIGN.md §6.22). */
export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(
    (onChange) => realtime().onStatusChange(onChange),
    () => realtime().getStatus(),
    () => "idle",
  );
}

/** Runs `callback` after a dropped link is restored (ARCHITECTURE.md §4.4). */
export function useOnRealtimeReconnect(callback: () => void): void {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => realtime().onReconnect(() => latest.current()), []);
}

/** `/topic/buildings/{id}/status` — edge status changes and graph changes. */
export function useBuildingStatusUpdates(
  buildingId: number | null,
  onMessage: (message: BuildingStatusMessage) => void,
): void {
  const latest = useRef(onMessage);
  useEffect(() => {
    latest.current = onMessage;
  });
  useEffect(() => {
    if (buildingId === null) return undefined;
    return realtime().subscribe(buildingStatusTopic(buildingId), (body) => {
      const message = parseBuildingStatusMessage(body);
      if (message) latest.current(message);
    });
  }, [buildingId]);
}

/**
 * `/topic/routes/{routeId}` — reroutes for the route on screen (IMPLEMENTATION_PLAN T17.1).
 * Subscribing keeps the route active on the server; a new `routeId` resubscribes.
 */
export function useRouteUpdates(
  routeId: string | null,
  onMessage: (message: RouteUpdateMessage) => void,
): void {
  const latest = useRef(onMessage);
  useEffect(() => {
    latest.current = onMessage;
  });
  useEffect(() => {
    if (routeId === null) return undefined;
    return realtime().subscribe(routeTopic(routeId), (body) => {
      const message = parseRouteUpdateMessage(body);
      if (message) latest.current(message);
    });
  }, [routeId]);
}
