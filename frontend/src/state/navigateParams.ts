import type { AlgorithmId, Preferences } from "@/lib/api/types";
import { DEFAULT_PREFERENCES } from "./preferences";

/**
 * Navigate deep-link parameters (PRD §6.2, DESIGN.md §7.1, ARCHITECTURE.md §4.2).
 * IDs only, never personal data. Values come from outside the type system, so each is
 * validated and anything invalid falls back to "not set" (AGENTS.md §7.1).
 *
 *   /navigate?building=1&from=n101&to=l31&floor=2&wheelchair=1&algorithm=dijkstra&view=3d
 *
 * An endpoint is either a location (`l<id>`, e.g. from search or Explore) or a node
 * (`n<id>`, e.g. picked on the map or a QR code at an entrance).
 */

export type Endpoint =
  | { readonly kind: "location"; readonly id: number }
  | { readonly kind: "node"; readonly id: number };

export type MapView = "2d" | "3d";

export interface NavigateParams {
  readonly buildingId: number | null;
  readonly from: Endpoint | null;
  readonly to: Endpoint | null;
  readonly floorId: number | null;
  /** `null` when the URL carries no preference flags (session storage may fill them). */
  readonly preferences: Preferences | null;
  readonly algorithm: AlgorithmId;
  readonly view: MapView;
}

export const PARAM = {
  building: "building",
  from: "from",
  to: "to",
  floor: "floor",
  wheelchair: "wheelchair",
  avoidStairs: "avoidStairs",
  preferElevator: "preferElevator",
  algorithm: "algorithm",
  view: "view",
} as const;

export const DEFAULT_ALGORITHM: AlgorithmId = "ASTAR";

interface ReadableParams {
  get(name: string): string | null;
}

const ID_PATTERN = /^[1-9][0-9]{0,15}$/;
const ENDPOINT_PATTERN = /^([ln])([1-9][0-9]{0,15})$/;

export function parseId(value: string | null): number | null {
  if (value === null || !ID_PATTERN.test(value.trim())) return null;
  const id = Number(value.trim());
  return Number.isSafeInteger(id) ? id : null;
}

export function parseEndpoint(value: string | null): Endpoint | null {
  const match = value === null ? null : ENDPOINT_PATTERN.exec(value.trim());
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id)) return null;
  return match[1] === "l" ? { kind: "location", id } : { kind: "node", id };
}

export function formatEndpoint(endpoint: Endpoint): string {
  return `${endpoint.kind === "location" ? "l" : "n"}${endpoint.id}`;
}

export function sameEndpoint(a: Endpoint | null, b: Endpoint | null): boolean {
  return a !== null && b !== null && a.kind === b.kind && a.id === b.id;
}

function isOn(value: string | null): boolean {
  return value === "1" || value === "true";
}

export function parseNavigateParams(params: ReadableParams): NavigateParams {
  const hasPreference =
    params.get(PARAM.wheelchair) !== null ||
    params.get(PARAM.avoidStairs) !== null ||
    params.get(PARAM.preferElevator) !== null;
  return {
    buildingId: parseId(params.get(PARAM.building)),
    from: parseEndpoint(params.get(PARAM.from)),
    to: parseEndpoint(params.get(PARAM.to)),
    floorId: parseId(params.get(PARAM.floor)),
    preferences: hasPreference
      ? {
          wheelchairAccessible: isOn(params.get(PARAM.wheelchair)),
          avoidStairs: isOn(params.get(PARAM.avoidStairs)),
          preferElevator: isOn(params.get(PARAM.preferElevator)),
        }
      : null,
    algorithm: params.get(PARAM.algorithm)?.toLowerCase() === "dijkstra" ? "DIJKSTRA" : "ASTAR",
    view: params.get(PARAM.view)?.toLowerCase() === "3d" ? "3d" : "2d",
  };
}

/** Serialises to a query string, leaving out empty values and defaults. */
export function buildNavigateQuery(params: NavigateParams): string {
  const query = new URLSearchParams();
  if (params.buildingId !== null) query.set(PARAM.building, String(params.buildingId));
  if (params.from) query.set(PARAM.from, formatEndpoint(params.from));
  if (params.to) query.set(PARAM.to, formatEndpoint(params.to));
  if (params.floorId !== null) query.set(PARAM.floor, String(params.floorId));
  const preferences = params.preferences ?? DEFAULT_PREFERENCES;
  if (preferences.wheelchairAccessible) query.set(PARAM.wheelchair, "1");
  if (preferences.avoidStairs) query.set(PARAM.avoidStairs, "1");
  if (preferences.preferElevator) query.set(PARAM.preferElevator, "1");
  if (params.algorithm !== DEFAULT_ALGORITHM) query.set(PARAM.algorithm, "dijkstra");
  if (params.view === "3d") query.set(PARAM.view, "3d");
  return query.toString();
}

/** `/navigate?building=1&to=l31` — used by Explore's "Navigate here" and the landing page. */
export function navigateHref(buildingId: number, to?: Endpoint): string {
  const query = new URLSearchParams({ [PARAM.building]: String(buildingId) });
  if (to) query.set(PARAM.to, formatEndpoint(to));
  return `/navigate?${query.toString()}`;
}
