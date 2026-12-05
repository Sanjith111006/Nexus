import { indexById } from "@/lib/map/geometry";
import {
  cameraForFloor,
  floorOpacity,
  floorSlabBox,
  revealWindows,
  routeLength3D,
  isSegmentActive,
  roomBox,
  routeSegments3D,
  sceneFrame,
  toScene,
  UNFOCUSED_FLOOR_OPACITY,
} from "@/lib/map/scene3d";
import { FLOORS, LOCATIONS, NODES, ROUTE } from "../../support/mapFixture";

const frame = sceneFrame(FLOORS);
const floorsById = indexById(FLOORS);
const nodesById = indexById(NODES);

describe("3D scene helpers", () => {
  it("centres the building and maps plan y to scene z", () => {
    expect(frame).toEqual({ centreX: 20, centreZ: 12, span: 40, topElevation: 4 });
    expect(toScene(frame, 0, 0, 4)).toEqual([-20, 4, -12]);
  });

  it("stacks slabs at floor elevation with rooms sitting on them", () => {
    const [ground, first] = FLOORS;
    if (!ground || !first) throw new Error("fixture floors missing");
    expect(floorSlabBox(frame, first).centre[1]).toBeCloseTo(3.9);
    expect(floorSlabBox(frame, ground).size).toEqual([40, 0.2, 24]);
    const room = LOCATIONS[0];
    if (!room) throw new Error("fixture location missing");
    const box = roomBox(frame, ground, room);
    expect(box.size).toEqual([10, 0.8, 8]);
    expect(box.centre).toEqual([9 - 20, 0.4, 5 - 12]);
  });

  it("fades floors other than the focused one", () => {
    expect(floorOpacity(1, 1)).toBe(1);
    expect(floorOpacity(2, 1)).toBe(UNFOCUSED_FLOOR_OPACITY);
    expect(floorOpacity(2, null)).toBe(1);
  });

  it("splits the route into floor runs and the floor change", () => {
    const segments = routeSegments3D(frame, ROUTE, nodesById, floorsById);
    expect(segments.map((s) => [s.floorIds, s.points.length])).toEqual([
      [[1], 4],
      [[1, 2], 2],
      [[2], 3],
    ]);
    const [groundRun, lift, upperRun] = segments;
    if (!groundRun || !lift || !upperRun) throw new Error("segments missing");
    expect(isSegmentActive(groundRun, 1)).toBe(true);
    expect(isSegmentActive(upperRun, 1)).toBe(false);
    expect(isSegmentActive(lift, 2)).toBe(true);
    expect(isSegmentActive(upperRun, null)).toBe(true);
  });

  it("frames the focused floor from above", () => {
    const view = cameraForFloor(frame, FLOORS[1] ?? null);
    expect(view.target).toEqual([0, 4, 0]);
    expect(view.position[1]).toBeGreaterThan(4);
  });

  it("moves the camera back for narrow canvases so the whole building stays in view", () => {
    const square = cameraForFloor(frame, null, { aspect: 1, fovDegrees: 45 });
    const narrow = cameraForFloor(frame, null, { aspect: 0.4, fovDegrees: 45 });
    const distance = (view: typeof square) =>
      Math.hypot(
        view.position[0] - view.target[0],
        view.position[1] - view.target[1],
        view.position[2] - view.target[2],
      );
    expect(distance(narrow)).toBeGreaterThan(distance(square) * 2);
    // The building's bounding sphere fits inside the vertical field of view.
    const radius = Math.hypot(40, 24, 4 + 0.8) / 2;
    expect(radius / distance(square)).toBeLessThan(Math.sin((22.5 * Math.PI) / 180));
  });

  it("draws segments on one after another in proportion to their length", () => {
    const segments = routeSegments3D(frame, ROUTE, nodesById, floorsById);
    const total = routeLength3D(segments);
    // Ground run 28 m, lift 4 m (straight up), upper run 18 m.
    expect(total).toBeCloseTo(50);
    const windows = revealWindows(segments, 1000);
    expect(windows.map((w) => Math.round(w.delayMs))).toEqual([0, 560, 640]);
    expect(windows.map((w) => Math.round(w.durationMs))).toEqual([560, 80, 360]);
    expect(revealWindows([], 1000)).toEqual([]);
  });
});
