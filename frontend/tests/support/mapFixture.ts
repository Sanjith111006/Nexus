import type {
  MapBuilding,
  MapEdge,
  MapFloor,
  MapLocation,
  MapNode,
  MapRoute,
} from "@/lib/map/types";

/** A small two-floor building shaped like the `/map` payload (API.md §6.2 P2). */
export const BUILDING: MapBuilding = { id: 1, name: "NEXUS Demo Block" };

export const FLOORS: readonly MapFloor[] = [
  {
    id: 1,
    level: 0,
    name: "Ground",
    shortLabel: "G",
    elevationMeters: 0,
    widthMeters: 40,
    depthMeters: 24,
  },
  {
    id: 2,
    level: 1,
    name: "Floor 1",
    shortLabel: "1",
    elevationMeters: 4,
    widthMeters: 40,
    depthMeters: 24,
  },
];

function node(
  id: number,
  floorId: number,
  type: MapNode["type"],
  x: number,
  y: number,
  extra: Partial<MapNode> = {},
): MapNode {
  return { id, floorId, code: `N${id}`, name: null, type, x, y, selectable: false, ...extra };
}

export const NODES: readonly MapNode[] = [
  node(101, 1, "ENTRANCE", 2, 12, { selectable: true, name: "Main Entrance" }),
  node(102, 1, "JUNCTION", 10, 12),
  node(103, 1, "CORRIDOR", 20, 12),
  node(104, 1, "ELEVATOR", 30, 12, { name: "Elevator A" }),
  node(105, 1, "STAIRS", 36, 12),
  node(204, 2, "ELEVATOR", 30, 12, { name: "Elevator A" }),
  node(202, 2, "JUNCTION", 20, 12),
  node(203, 2, "ROOM_DOOR", 12, 12),
];

function edge(
  id: number,
  sourceNodeId: number,
  targetNodeId: number,
  type: MapEdge["type"] = "CORRIDOR",
  extra: Partial<MapEdge> = {},
): MapEdge {
  return {
    id,
    sourceNodeId,
    targetNodeId,
    type,
    label: null,
    available: true,
    blocked: false,
    blockedReason: null,
    ...extra,
  };
}

export const EDGES: readonly MapEdge[] = [
  edge(501, 101, 102),
  edge(502, 102, 103),
  edge(503, 103, 104),
  edge(504, 104, 105, "CORRIDOR", {
    label: "Corridor C",
    blocked: true,
    blockedReason: "Cleaning",
  }),
  edge(520, 104, 204, "ELEVATOR"),
  edge(530, 204, 202),
  edge(531, 202, 203, "DOOR"),
];

export const LOCATIONS: readonly MapLocation[] = [
  {
    id: 11,
    floorId: 1,
    nodeId: 102,
    name: "Main Hall",
    roomCode: "G01",
    type: "ROOM",
    rect: { x: 4, y: 1, width: 10, depth: 8 },
  },
  {
    id: 12,
    floorId: 1,
    nodeId: 103,
    name: "Restroom",
    roomCode: "G02",
    type: "RESTROOM",
    rect: { x: 16, y: 15, width: 6, depth: 6 },
  },
  {
    id: 31,
    floorId: 2,
    nodeId: 203,
    name: "Networks Lab",
    roomCode: "201",
    type: "LAB",
    rect: { x: 6, y: 2, width: 10, depth: 8 },
  },
];

export const ROUTE: MapRoute = {
  nodeIds: [101, 102, 103, 104, 204, 202, 203],
  edgeIds: [501, 502, 503, 520, 530, 531],
};
