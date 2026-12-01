import type { AdminEdge, AdminFloor, AdminLocation, AdminNode } from "@/lib/api/types";
import { BUILDING_MAP } from "./buildingMap";

const META = { version: 3, createdAt: "2026-11-30T09:00:00Z", updatedAt: "2026-12-01T09:00:00Z" };

export const ADMIN_BUILDING = { ...BUILDING_MAP.building, ...META };
export const ADMIN_FLOORS: readonly AdminFloor[] = BUILDING_MAP.floors.map((floor) => ({
  ...floor,
  ...META,
}));
export const ADMIN_NODES: readonly AdminNode[] = BUILDING_MAP.nodes.map((node) => ({
  ...node,
  ...META,
}));
export const ADMIN_EDGES: readonly AdminEdge[] = BUILDING_MAP.edges.map((edge) => ({
  ...edge,
  ...META,
  buildingId: 1,
}));
export const ADMIN_LOCATIONS: readonly AdminLocation[] = BUILDING_MAP.locations.map((location) => ({
  ...location,
  ...META,
}));

export function list<T>(items: readonly T[]) {
  return { items, total: items.length, limit: 500, offset: 0 };
}

export const ADMIN_CONTEXT = { buildingId: 1, floors: ADMIN_FLOORS, nodes: ADMIN_NODES };

/** Test helper: fails loudly instead of using a non-null assertion (AGENTS.md §7.1). */
export function must<T>(value: T | undefined | null, what = "value"): T {
  if (value === undefined || value === null) throw new Error(`Missing ${what} in fixture`);
  return value;
}
