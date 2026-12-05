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

/** The part of the canvas the camera frames into (after page insets) and its vertical FOV. */
export interface CameraView {
  readonly aspect: number;
  readonly fovDegrees: number;
}

/** Margin around the building when the camera frames it. */
const CAMERA_FRAME_MARGIN = 1.08;
/** Three-quarter view direction (normalised below): from the front-right, above. */
const VIEW_DIRECTION: Vec3 = [0.6, 0.75, 0.8];

/**
 * Camera target and position that keep the whole building in view from a three-quarter angle,
 * aimed at the focused floor. The distance fits the building's bounding sphere into the
 * narrower of the horizontal and vertical fields of view, so tall or narrow canvases (a drawer
 * over the map, a phone) still show every floor.
 */
export function cameraForFloor(
  frame: SceneFrame,
  floor: MapFloor | null,
  view: CameraView = { aspect: 1, fovDegrees: 45 },
): {
  readonly target: Vec3;
  readonly position: Vec3;
} {
  const elevation = floor ? floor.elevationMeters : frame.topElevation / 2;
  const height = frame.topElevation + ROOM_HEIGHT_METERS;
  const radius = Math.hypot(frame.centreX * 2, frame.centreZ * 2, height) / 2;
  const vertical = (view.fovDegrees * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * Math.max(0.1, view.aspect));
  const distance = (radius / Math.sin(Math.min(vertical, horizontal) / 2)) * CAMERA_FRAME_MARGIN;
  const length = Math.hypot(...VIEW_DIRECTION);
  const [dx, dy, dz] = VIEW_DIRECTION.map((component) => (component / length) * distance) as [
    number,
    number,
    number,
  ];
  return {
    target: [0, elevation, 0],
    position: [dx, elevation + dy, dz],
  };
}

export interface RevealWindow {
  readonly delayMs: number;
  readonly durationMs: number;
}

function polylineLength3D(points: readonly Vec3[]): number {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (a && b) {
      length += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
  }
  return length;
}

/** Total walked length of the route segments in the scene (metres). */
export function routeLength3D(segments: readonly RouteSegment3D[]): number {
  return segments.reduce((total, segment) => total + polylineLength3D(segment.points), 0);
}

/**
 * When each segment starts and how long it takes, so the route draws on continuously from
 * source to destination over `totalDurationMs` (DESIGN.md §9.4, `motion.route`).
 */
export function revealWindows(
  segments: readonly RouteSegment3D[],
  totalDurationMs: number,
): readonly RevealWindow[] {
  const total = routeLength3D(segments);
  let travelled = 0;
  return segments.map((segment) => {
    const length = polylineLength3D(segment.points);
    const window = {
      delayMs: total > 0 ? (travelled / total) * totalDurationMs : 0,
      durationMs: total > 0 ? (length / total) * totalDurationMs : 0,
    };
    travelled += length;
    return window;
  });
}
