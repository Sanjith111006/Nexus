import {
  chevronsAlong,
  indexById,
  nearestNode,
  polylineLength,
  ROUTE_DRAW_MAX_MS,
  ROUTE_DRAW_MIN_MS,
  routeDrawDurationMs,
  routeFloorIds,
  routeRunsOnFloor,
  routeTransitionsOnFloor,
  unavailableElevatorNodeIds,
} from "@/lib/map/geometry";
import { EDGES, FLOORS, NODES, ROUTE } from "../../support/mapFixture";

const nodesById = indexById(NODES);
const floorsById = indexById(FLOORS);

describe("route geometry", () => {
  it("splits a route into runs per floor", () => {
    expect(routeRunsOnFloor(ROUTE, nodesById, 1).map((run) => run.map((n) => n.id))).toEqual([
      [101, 102, 103, 104],
    ]);
    expect(routeRunsOnFloor(ROUTE, nodesById, 2).map((run) => run.map((n) => n.id))).toEqual([
      [204, 202, 203],
    ]);
  });

  it("keeps separate runs when a route leaves a floor and returns", () => {
    const route = { nodeIds: [102, 104, 204, 104, 103], edgeIds: [1, 2, 3, 4] };
    expect(routeRunsOnFloor(route, nodesById, 1)).toHaveLength(2);
  });

  it("lists visited floors without consecutive repeats", () => {
    expect(routeFloorIds(ROUTE, nodesById)).toEqual([1, 2]);
  });

  it("finds floor transitions with direction", () => {
    const up = routeTransitionsOnFloor(ROUTE, nodesById, floorsById, 1);
    expect(up).toHaveLength(1);
    expect(up[0]?.node.id).toBe(104);
    expect(up[0]?.targetFloor.id).toBe(2);
    expect(up[0]?.direction).toBe("up");

    const reversed = { nodeIds: [...ROUTE.nodeIds].reverse(), edgeIds: [] };
    expect(routeTransitionsOnFloor(reversed, nodesById, floorsById, 2)[0]?.direction).toBe("down");
    expect(routeTransitionsOnFloor(ROUTE, nodesById, floorsById, 2)).toEqual([]);
    expect(routeTransitionsOnFloor(ROUTE, nodesById, floorsById, 99)).toEqual([]);
  });
});

describe("polylines", () => {
  it("measures length and places chevrons at even spacing", () => {
    const line = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
    ];
    expect(polylineLength(line)).toBe(150);
    const chevrons = chevronsAlong(line, 50);
    expect(chevrons.map((c) => [c.x, c.y, c.angleDegrees])).toEqual([
      [25, 0, 0],
      [75, 0, 0],
      [100, 25, 90],
    ]);
    expect(chevronsAlong(line, 0)).toEqual([]);
    expect(chevronsAlong([{ x: 1, y: 1 }], 10)).toEqual([]);
  });

  it("scales the draw-on duration with length and caps it", () => {
    expect(routeDrawDurationMs(0)).toBe(ROUTE_DRAW_MIN_MS);
    expect(routeDrawDurationMs(30)).toBe(900);
    expect(routeDrawDurationMs(10_000)).toBe(ROUTE_DRAW_MAX_MS);
    expect(routeDrawDurationMs(-5)).toBe(ROUTE_DRAW_MIN_MS);
  });
});

describe("node lookup", () => {
  it("finds the nearest node matching a predicate within a radius", () => {
    const floorNodes = NODES.filter((n) => n.floorId === 1);
    expect(nearestNode(floorNodes, { x: 9, y: 12 }, 3)?.id).toBe(102);
    expect(nearestNode(floorNodes, { x: 9, y: 12 }, 3, (n) => n.selectable)).toBeNull();
    expect(nearestNode(floorNodes, { x: 20, y: 0 }, 3)).toBeNull();
  });

  it("reports elevators whose elevator edges are all unavailable", () => {
    expect(unavailableElevatorNodeIds(NODES, EDGES).size).toBe(0);
    const down = EDGES.map((e) => (e.type === "ELEVATOR" ? { ...e, available: false } : e));
    expect([...unavailableElevatorNodeIds(NODES, down)].sort()).toEqual([104, 204]);
  });
});
