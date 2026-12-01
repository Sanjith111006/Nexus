/**
 * Pure geometry helpers shared by the 2D and 3D maps. They only interpret the route the server
 * returned (node and edge IDs); they never compute a route (AGENTS.md §0 rule 3).
 */
import type { MapEdge, MapFloor, MapNode, MapRoute } from "./types";
import type { Point } from "./viewTransform";

/** Screen spacing of direction chevrons along the route (DESIGN.md §9.4, ~48 px). */
export const CHEVRON_SPACING_PIXELS = 48;

/** `motion.route`: 600–1200 ms scaled by route length, capped (DESIGN.md §9.1). */
export const ROUTE_DRAW_MIN_MS = 600;
export const ROUTE_DRAW_MAX_MS = 1200;
const ROUTE_DRAW_MS_PER_METER = 10;

export function indexById<T extends { readonly id: number }>(
  items: readonly T[],
): ReadonlyMap<number, T> {
  return new Map(items.map((item) => [item.id, item]));
}

/**
 * The route's continuous runs on one floor, each as an ordered list of nodes. A route that
 * leaves a floor and comes back produces two runs.
 */
export function routeRunsOnFloor(
  route: MapRoute,
  nodesById: ReadonlyMap<number, MapNode>,
  floorId: number,
): readonly (readonly MapNode[])[] {
  const runs: MapNode[][] = [];
  let current: MapNode[] = [];
  for (const nodeId of route.nodeIds) {
    const node = nodesById.get(nodeId);
    if (node !== undefined && node.floorId === floorId) {
      current.push(node);
      continue;
    }
    if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}

/** IDs of the floors a route visits, in order, without consecutive repeats. */
export function routeFloorIds(
  route: MapRoute,
  nodesById: ReadonlyMap<number, MapNode>,
): readonly number[] {
  const floors: number[] = [];
  for (const nodeId of route.nodeIds) {
    const floorId = nodesById.get(nodeId)?.floorId;
    if (floorId !== undefined && floors.at(-1) !== floorId) {
      floors.push(floorId);
    }
  }
  return floors;
}

export interface FloorTransition {
  /** The stairs/elevator node on the current floor where the route leaves it. */
  readonly node: MapNode;
  readonly targetFloor: MapFloor;
  readonly direction: "up" | "down";
}

/** Where the route leaves `floorId` for another floor — drawn as a "To 2 ↑" badge (§9.4). */
export function routeTransitionsOnFloor(
  route: MapRoute,
  nodesById: ReadonlyMap<number, MapNode>,
  floorsById: ReadonlyMap<number, MapFloor>,
  floorId: number,
): readonly FloorTransition[] {
  const currentFloor = floorsById.get(floorId);
  if (currentFloor === undefined) {
    return [];
  }
  const transitions: FloorTransition[] = [];
  for (let index = 0; index < route.nodeIds.length - 1; index += 1) {
    const node = nodesById.get(route.nodeIds[index] ?? Number.NaN);
    const next = nodesById.get(route.nodeIds[index + 1] ?? Number.NaN);
    if (node === undefined || next === undefined) {
      continue;
    }
    if (node.floorId !== floorId || next.floorId === floorId) {
      continue;
    }
    const targetFloor = floorsById.get(next.floorId);
    if (targetFloor === undefined) {
      continue;
    }
    transitions.push({
      node,
      targetFloor,
      direction: targetFloor.level > currentFloor.level ? "up" : "down",
    });
  }
  return transitions;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polylineLength(points: readonly Point[]): number {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    if (previous !== undefined && point !== undefined) {
      length += distance(previous, point);
    }
  }
  return length;
}

export interface Chevron extends Point {
  /** Direction of travel in degrees, 0 = +x, clockwise in screen space. */
  readonly angleDegrees: number;
}

/**
 * Evenly spaced direction markers along a polyline, the first half a spacing from the start,
 * so direction reads without animation (DESIGN.md §9.4).
 */
export function chevronsAlong(points: readonly Point[], spacing: number): readonly Chevron[] {
  if (spacing <= 0) {
    return [];
  }
  const chevrons: Chevron[] = [];
  let nextAt = spacing / 2;
  let travelled = 0;
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    if (start === undefined || end === undefined) {
      continue;
    }
    const length = distance(start, end);
    if (length === 0) {
      continue;
    }
    const angleDegrees = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
    while (nextAt <= travelled + length) {
      const t = (nextAt - travelled) / length;
      chevrons.push({
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t,
        angleDegrees,
      });
      nextAt += spacing;
    }
    travelled += length;
  }
  return chevrons;
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Draw-on duration for a route of the given plan length. */
export function routeDrawDurationMs(lengthMeters: number): number {
  const scaled = ROUTE_DRAW_MIN_MS + Math.max(0, lengthMeters) * ROUTE_DRAW_MS_PER_METER;
  return Math.min(ROUTE_DRAW_MAX_MS, Math.round(scaled));
}

/** The nearest node on a floor within `maxDistanceMeters`, used by map-pick mode. */
export function nearestNode(
  nodes: readonly MapNode[],
  point: Point,
  maxDistanceMeters: number,
  predicate: (node: MapNode) => boolean = () => true,
): MapNode | null {
  let best: MapNode | null = null;
  let bestDistance = maxDistanceMeters;
  for (const node of nodes) {
    if (!predicate(node)) {
      continue;
    }
    const d = distance(node, point);
    if (d < bestDistance || (d === bestDistance && best !== null && node.id < best.id)) {
      best = node;
      bestDistance = d;
    }
  }
  return best;
}

/** Elevator nodes are unavailable when every elevator edge touching them is unavailable. */
export function unavailableElevatorNodeIds(
  nodes: readonly MapNode[],
  edges: readonly MapEdge[],
): ReadonlySet<number> {
  const elevatorIds = new Set(nodes.filter((n) => n.type === "ELEVATOR").map((n) => n.id));
  const hasAvailableEdge = new Set<number>();
  const hasEdge = new Set<number>();
  for (const edge of edges) {
    if (edge.type !== "ELEVATOR") {
      continue;
    }
    for (const nodeId of [edge.sourceNodeId, edge.targetNodeId]) {
      if (!elevatorIds.has(nodeId)) {
        continue;
      }
      hasEdge.add(nodeId);
      if (edge.available) {
        hasAvailableEdge.add(nodeId);
      }
    }
  }
  return new Set([...hasEdge].filter((nodeId) => !hasAvailableEdge.has(nodeId)));
}
