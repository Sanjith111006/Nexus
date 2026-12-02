import type { BuildingMap, Floor, Location, Node } from "@/lib/api/types";
import type { Endpoint } from "./navigateParams";

/** An endpoint resolved against the building map. */
export interface ResolvedEndpoint {
  readonly endpoint: Endpoint;
  readonly nodeId: number;
  /** Names the arrival step when the destination is a location (API.md N2). */
  readonly locationId: number | null;
  readonly floorId: number;
  /** "Networks Lab (201)", "Main Entrance", or the node code. */
  readonly label: string;
}

export function locationLabel(location: Pick<Location, "name" | "roomCode">): string {
  return location.roomCode ? `${location.name} (${location.roomCode})` : location.name;
}

function nodeLabel(node: Node, locations: readonly Location[]): string {
  const attached = locations.find((location) => location.nodeId === node.id);
  if (attached) return locationLabel(attached);
  return node.name ?? node.code;
}

/** PRD FR-NAV-11: a route endpoint must be selectable or attached to a location. */
export function isRoutableNode(node: Node, locations: readonly Location[]): boolean {
  return node.selectable || locations.some((location) => location.nodeId === node.id);
}

/** Returns `null` when the endpoint no longer exists in this building or can't be routed to. */
export function resolveEndpoint(
  endpoint: Endpoint | null,
  map: Pick<BuildingMap, "nodes" | "locations">,
): ResolvedEndpoint | null {
  if (endpoint === null) return null;
  if (endpoint.kind === "location") {
    const location = map.locations.find((candidate) => candidate.id === endpoint.id);
    if (!location) return null;
    return {
      endpoint,
      nodeId: location.nodeId,
      locationId: location.id,
      floorId: location.floorId,
      label: locationLabel(location),
    };
  }
  const node = map.nodes.find((candidate) => candidate.id === endpoint.id);
  if (!node || !isRoutableNode(node, map.locations)) return null;
  return {
    endpoint,
    nodeId: node.id,
    locationId: null,
    floorId: node.floorId,
    label: nodeLabel(node, map.locations),
  };
}

/** Floors sorted by level, lowest first (API.md P2 order). */
export function sortedFloors(floors: readonly Floor[]): readonly Floor[] {
  return [...floors].sort((a, b) => a.level - b.level);
}

/**
 * DD6: the floor shown when Navigate opens — the URL floor if valid, else the source's floor,
 * else the ground floor (level 0), else the lowest floor.
 */
export function defaultFloorId(
  floors: readonly Floor[],
  requested: number | null,
  source: ResolvedEndpoint | null,
): number | null {
  if (requested !== null && floors.some((floor) => floor.id === requested)) return requested;
  if (source) return source.floorId;
  const ordered = sortedFloors(floors);
  return (ordered.find((floor) => floor.level === 0) ?? ordered[0])?.id ?? null;
}
