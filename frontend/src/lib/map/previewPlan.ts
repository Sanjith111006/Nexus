/**
 * Static illustration data for the Landing hero (IMPLEMENTATION_PLAN T11.2, DESIGN.md §12.1):
 * the ground floor of the seed building ("NEXUS Demo Block", DATABASE.md §10.4) with one fixed
 * sample route. It is a picture, not navigation data — no API call and no route calculation —
 * so the Landing page stays static. IDs are local to this file.
 */
import type { MapBuilding, MapEdge, MapFloor, MapLocation, MapNode, MapRoute } from "./types";

export const PREVIEW_BUILDING: MapBuilding = { id: 0, name: "NEXUS Demo Block" };

export const PREVIEW_FLOORS: readonly MapFloor[] = [
  {
    id: 1,
    level: 0,
    name: "Ground",
    shortLabel: "G",
    elevationMeters: 0,
    widthMeters: 60,
    depthMeters: 30,
  },
];

function node(id: number, code: string, type: MapNode["type"], x: number, y: number): MapNode {
  return { id, floorId: 1, code, name: null, type, x, y, selectable: false };
}

export const PREVIEW_NODES: readonly MapNode[] = [
  node(1, "ENTRANCE_MAIN", "ENTRANCE", 5, 15),
  node(2, "ENTRANCE_EAST", "ENTRANCE", 58, 15),
  node(3, "JCT_G_01", "JUNCTION", 12, 15),
  node(4, "JCT_G_02", "JUNCTION", 30, 15),
  node(5, "JCT_G_03", "JUNCTION", 48, 15),
  node(6, "STAIRS_A_G", "STAIRS", 12, 25),
  node(7, "ELEV_A_G", "ELEVATOR", 30, 25),
  node(8, "STAIRS_B_G", "STAIRS", 48, 25),
  node(9, "DOOR_LIB_G01", "ROOM_DOOR", 20, 8),
  node(10, "DOOR_WC_G02", "ROOM_DOOR", 40, 8),
];

function edge(id: number, sourceNodeId: number, targetNodeId: number): MapEdge {
  return {
    id,
    sourceNodeId,
    targetNodeId,
    type: "CORRIDOR",
    label: null,
    available: true,
    blocked: false,
    blockedReason: null,
  };
}

export const PREVIEW_EDGES: readonly MapEdge[] = [
  edge(1, 1, 3),
  edge(2, 3, 4),
  edge(3, 4, 5),
  edge(4, 5, 2),
  edge(5, 4, 10),
];

function location(
  id: number,
  nodeId: number,
  name: string,
  roomCode: string | null,
  type: MapLocation["type"],
  rect: MapLocation["rect"],
): MapLocation {
  return { id, floorId: 1, nodeId, name, roomCode, type, rect };
}

export const PREVIEW_LOCATIONS: readonly MapLocation[] = [
  location(1, 9, "Library", "G01", "FACILITY", { x: 14, y: 0, width: 12, depth: 8 }),
  location(2, 10, "Restroom", "G02", "RESTROOM", { x: 35, y: 0, width: 10, depth: 8 }),
  location(3, 1, "Main Entrance", null, "ENTRANCE", { x: 0, y: 12, width: 4, depth: 6 }),
  location(4, 2, "East Entrance", null, "ENTRANCE", { x: 56, y: 12, width: 4, depth: 6 }),
];

/** Main Entrance → Restroom G02, as the server returns it for the seed. */
export const PREVIEW_ROUTE: MapRoute = { nodeIds: [1, 3, 4, 10], edgeIds: [1, 2, 5] };
