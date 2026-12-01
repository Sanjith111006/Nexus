/**
 * Pure helpers for the 3D building view (`map3d`). They map plan metres to scene coordinates
 * and split the server's route by floor; they import nothing from Three.js so the 2D path and
 * unit tests stay free of it (ARCHITECTURE.md §3.2).
 *
 * Scene axes: x = plan x, y = up (elevation), z = plan y. The building is centred on the origin.
 */
import type { MapFloor, MapLocation, MapNode, MapRoute } from "./types";

export type Vec3 = readonly [number, number, number];

/** Opacity of floors other than the focused one (DESIGN.md §9.5). */
export const UNFOCUSED_FLOOR_OPACITY = 0.25;
export const FLOOR_SLAB_THICKNESS_METERS = 0.2;
export const ROOM_HEIGHT_METERS = 0.8;
/** The route floats just above the slab so it is never hidden inside it. */
export const ROUTE_LIFT_METERS = 0.35;

export interface SceneFrame {
  readonly centreX: number;
  readonly centreZ: number;
  /** Largest plan dimension across floors — used to size the camera distance. */
  readonly span: number;
  readonly topElevation: number;
}

export function sceneFrame(floors: readonly MapFloor[]): SceneFrame {
  const width = Math.max(1, ...floors.map((f) => f.widthMeters));
  const depth = Math.max(1, ...floors.map((f) => f.depthMeters));
  return {
    centreX: width / 2,
    centreZ: depth / 2,
    span: Math.max(width, depth),
    topElevation: Math.max(0, ...floors.map((f) => f.elevationMeters)),
  };
}

export function toScene(frame: SceneFrame, x: number, y: number, elevation: number): Vec3 {
  return [x - frame.centreX, elevation, y - frame.centreZ];
}

export function floorOpacity(floorId: number, focusFloorId: number | null): number {
  return focusFloorId === null || floorId === focusFloorId ? 1 : UNFOCUSED_FLOOR_OPACITY;
}

export interface Box {
  readonly centre: Vec3;
  readonly size: Vec3;
}

export function floorSlabBox(frame: SceneFrame, floor: MapFloor): Box {
  return {
    centre: toScene(
      frame,
      floor.widthMeters / 2,
      floor.depthMeters / 2,
      floor.elevationMeters - FLOOR_SLAB_THICKNESS_METERS / 2,
    ),
    size: [floor.widthMeters, FLOOR_SLAB_THICKNESS_METERS, floor.depthMeters],
  };
}

export function roomBox(frame: SceneFrame, floor: MapFloor, location: MapLocation): Box {
  const { x, y, width, depth } = location.rect;
  return {
    centre: toScene(
      frame,
      x + width / 2,
      y + depth / 2,
      floor.elevationMeters + ROOM_HEIGHT_METERS / 2,
    ),
    size: [width, ROOM_HEIGHT_METERS, depth],
  };
}

export function nodePosition(
  frame: SceneFrame,
  node: MapNode,
  floorsById: ReadonlyMap<number, MapFloor>,
  lift = ROUTE_LIFT_METERS,
): Vec3 | null {
  const floor = floorsById.get(node.floorId);
  return floor ? toScene(frame, node.x, node.y, floor.elevationMeters + lift) : null;
}

export interface RouteSegment3D {
  readonly points: readonly Vec3[];
  /** One floor for a same-floor run; the two floors for a stair/elevator segment. */
  readonly floorIds: readonly number[];
}

/**
 * The route as consecutive segments: one per same-floor run plus one per floor change, so
 * segments away from the focused floor can be drawn inactive (DESIGN.md §9.4).
 */
export function routeSegments3D(
  frame: SceneFrame,
  route: MapRoute,
  nodesById: ReadonlyMap<number, MapNode>,
  floorsById: ReadonlyMap<number, MapFloor>,
): readonly RouteSegment3D[] {
  const segments: { points: Vec3[]; floorIds: number[] }[] = [];
  let previous: { node: MapNode; point: Vec3 } | null = null;
  for (const nodeId of route.nodeIds) {
    const node = nodesById.get(nodeId);
    const point = node ? nodePosition(frame, node, floorsById) : null;
    if (!node || !point) {
      continue;
    }
    const last = segments.at(-1);
    if (previous === null) {
      segments.push({ points: [point], floorIds: [node.floorId] });
    } else if (previous.node.floorId !== node.floorId) {
      segments.push({
        points: [previous.point, point],
        floorIds: [previous.node.floorId, node.floorId],
      });
    } else if (last && last.floorIds.length === 1 && last.floorIds[0] === node.floorId) {
      last.points.push(point);
    } else {
      segments.push({ points: [previous.point, point], floorIds: [node.floorId] });
    }
    previous = { node, point };
  }
  return segments.filter((segment) => segment.points.length > 1);
}

/** A segment is active when it is on, or leads to or from, the focused floor. */
export function isSegmentActive(segment: RouteSegment3D, focusFloorId: number | null): boolean {
  return focusFloorId === null || segment.floorIds.includes(focusFloorId);
}

/** Camera target and distance that frame one floor from a three-quarter view. */
export function cameraForFloor(
  frame: SceneFrame,
  floor: MapFloor | null,
): {
  readonly target: Vec3;
  readonly position: Vec3;
} {
  const elevation = floor ? floor.elevationMeters : frame.topElevation / 2;
  const distance = frame.span * 0.9;
  return {
    target: [0, elevation, 0],
    position: [distance * 0.6, elevation + distance * 0.75, distance * 0.8],
  };
}
