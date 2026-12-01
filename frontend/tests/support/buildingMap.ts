import type { BuildingMap, Edge, RouteResponse } from "@/lib/api/types";
import { BUILDING, EDGES, FLOORS, LOCATIONS, NODES } from "./mapFixture";

/** Person 3's map fixture widened to the full API.md P2 payload. */
export const BUILDING_MAP: BuildingMap = {
  building: { ...BUILDING, description: null, address: null },
  floors: FLOORS.map((floor) => ({ ...floor, buildingId: BUILDING.id })),
  nodes: NODES,
  edges: EDGES.map((edge): Edge => ({
    ...edge,
    distanceMeters: 10,
    bidirectional: true,
    accessible: edge.type !== "STAIRS",
  })),
  locations: LOCATIONS.map((location) => ({ ...location, description: null })),
  generatedAt: "2026-12-01T10:00:00Z",
};

/** Main Hall (G, node 102) → Networks Lab (floor 1, node 203). */
export const FOUND_ROUTE: RouteResponse = {
  status: "FOUND",
  reason: null,
  alreadyAtDestination: false,
  routeId: "1b8a0f6e-3c2d-4f7a-8e91-5a4c2b7d9e10",
  algorithm: "ASTAR",
  preferences: { wheelchairAccessible: false, avoidStairs: false, preferElevator: false },
  nodeIds: [102, 103, 104, 204, 202, 203],
  edgeIds: [502, 503, 520, 530, 531],
  floorIds: [1, 2],
  floorChanges: 1,
  distanceMeters: 42.5,
  estimatedTimeSeconds: 56,
  instructions: [
    {
      index: 0,
      kind: "START",
      text: "Start at Main Hall",
      nodeId: 102,
      floorId: 1,
      targetFloorId: null,
      distanceMeters: 20,
    },
    {
      index: 1,
      kind: "ELEVATOR_UP",
      text: "Take the elevator to Floor 1",
      nodeId: 104,
      floorId: 1,
      targetFloorId: 2,
      distanceMeters: 4,
    },
    {
      index: 2,
      kind: "ARRIVE",
      text: "Arrive at Networks Lab (201)",
      nodeId: 202,
      floorId: 2,
      targetFloorId: null,
      distanceMeters: 18.5,
    },
  ],
  blockedEdgeIds: [],
};

export function noRoute(reason: "UNREACHABLE" | "NO_ACCESSIBLE_ROUTE"): RouteResponse {
  return {
    ...FOUND_ROUTE,
    status: "NO_ROUTE",
    reason,
    routeId: null,
    nodeIds: [],
    edgeIds: [],
    floorIds: [],
    floorChanges: 0,
    distanceMeters: 0,
    estimatedTimeSeconds: 0,
    instructions: [],
    blockedEdgeIds: [504],
  };
}
