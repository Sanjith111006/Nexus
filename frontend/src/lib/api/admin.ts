import { apiRequest } from "./client";
import type {
  AdminBuilding,
  AdminEdge,
  AdminFloor,
  AdminLocation,
  AdminNode,
  BuildingInput,
  ClosuresResponse,
  EdgeClosureResponse,
  EdgeInput,
  EdgeResponse,
  FloorInput,
  ListResponse,
  LocationInput,
  NodeInput,
  ObstacleRecord,
} from "./types";

/**
 * Admin endpoints (API.md §6.4–§6.5). Every call needs the ADMIN role, which the backend
 * enforces; a `401` sends the user to login through the fetch wrapper (PRD §10.1).
 */

/** API.md §2.3: max page size. Admin lists are small, so pages load whole. */
export const ADMIN_LIST_LIMIT = 500;

type Query = Readonly<Record<string, string | number | boolean | null | undefined>>;

/** The resources sharing the list/create/update/delete pattern, keyed by URL segment. */
export interface AdminResources {
  readonly buildings: { readonly entity: AdminBuilding; readonly input: BuildingInput };
  readonly floors: { readonly entity: AdminFloor; readonly input: FloorInput };
  readonly locations: { readonly entity: AdminLocation; readonly input: LocationInput };
  readonly nodes: { readonly entity: AdminNode; readonly input: NodeInput };
  readonly edges: { readonly entity: AdminEdge; readonly input: EdgeInput };
}

export type AdminResource = keyof AdminResources;
export type AdminEntity<R extends AdminResource> = AdminResources[R]["entity"];
export type AdminInput<R extends AdminResource> = AdminResources[R]["input"];

/** B1 F1 L1 G1 E1. */
export function listAdmin<R extends AdminResource>(
  resource: R,
  query: Query = {},
  signal?: AbortSignal,
): Promise<ListResponse<AdminEntity<R>>> {
  return apiRequest<ListResponse<AdminEntity<R>>>(`/admin/${resource}`, {
    query: { limit: ADMIN_LIST_LIMIT, ...query },
    ...(signal ? { signal } : {}),
  });
}

/** B2 F2 L2 G2 E2 — never retried automatically (creates are not idempotent). */
export function createAdmin<R extends AdminResource>(
  resource: R,
  input: AdminInput<R>,
): Promise<AdminEntity<R>> {
  return apiRequest<AdminEntity<R>>(`/admin/${resource}`, { method: "POST", body: input });
}

/**
 * B3 F3 L3 G3 E3 — `version` is the one last read; a stale one gives `409 VERSION_CONFLICT`.
 * Floors cannot change building, so F3 drops `buildingId` (API.md §6.4).
 */
export function updateAdmin<R extends AdminResource>(
  resource: R,
  id: number,
  input: AdminInput<R>,
  version: number,
): Promise<AdminEntity<R>> {
  const body: Record<string, unknown> = { ...input, version };
  if (resource === "floors") delete body.buildingId;
  return apiRequest<AdminEntity<R>>(`/admin/${resource}/${id}`, { method: "PUT", body });
}

/** B4 F4 L4 G4 E4. G4 takes `deleteEdges`. */
export function deleteAdmin(resource: AdminResource, id: number, query: Query = {}): Promise<void> {
  return apiRequest<void>(`/admin/${resource}/${id}`, { method: "DELETE", query });
}

/** C1 — idempotent, so a network failure is retried once (API.md §13.3). */
export function blockEdge(edgeId: number, reason: string | null): Promise<EdgeClosureResponse> {
  return apiRequest<EdgeClosureResponse>(`/admin/edges/${edgeId}/block`, {
    method: "PATCH",
    body: reason ? { reason } : {},
    retry: "networkOnly",
  });
}

/** C2. */
export function unblockEdge(edgeId: number): Promise<EdgeResponse> {
  return apiRequest<EdgeResponse>(`/admin/edges/${edgeId}/unblock`, {
    method: "PATCH",
    retry: "networkOnly",
  });
}

/** C3 — elevators only. */
export function setEdgeAvailability(
  edgeId: number,
  available: boolean,
): Promise<EdgeClosureResponse> {
  return apiRequest<EdgeClosureResponse>(`/admin/edges/${edgeId}/availability`, {
    method: "PATCH",
    body: { available },
    retry: "networkOnly",
  });
}

/** C4. */
export function getClosures(buildingId: number, signal?: AbortSignal): Promise<ClosuresResponse> {
  return apiRequest<ClosuresResponse>("/admin/closures", {
    query: { buildingId },
    ...(signal ? { signal } : {}),
  });
}

/** C5 — newest first. */
export function listObstacles(
  buildingId: number,
  signal?: AbortSignal,
): Promise<ListResponse<ObstacleRecord>> {
  return apiRequest<ListResponse<ObstacleRecord>>("/admin/obstacles", {
    query: { buildingId, sort: "-createdAt", limit: 50 },
    ...(signal ? { signal } : {}),
  });
}
