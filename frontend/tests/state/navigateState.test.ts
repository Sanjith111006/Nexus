import { beforeEach } from "vitest";
import { defaultFloorId, isRoutableNode, resolveEndpoint } from "@/state/endpoints";
import {
  buildNavigateQuery,
  navigateHref,
  parseEndpoint,
  parseNavigateParams,
} from "@/state/navigateParams";
import {
  DEFAULT_PREFERENCES,
  effectivePreferences,
  readSessionPreferences,
  writeSessionPreferences,
} from "@/state/preferences";
import { readRecentPlaces, rememberRecentPlace } from "@/state/recentPlaces";
import { BUILDING_MAP } from "../support/buildingMap";

describe("navigate URL parameters", () => {
  it("parses a full deep link", () => {
    const params = parseNavigateParams(
      new URLSearchParams(
        "building=1&from=n101&to=l31&floor=2&wheelchair=1&algorithm=dijkstra&view=3d",
      ),
    );
    expect(params).toEqual({
      buildingId: 1,
      from: { kind: "node", id: 101 },
      to: { kind: "location", id: 31 },
      floorId: 2,
      preferences: { wheelchairAccessible: true, avoidStairs: false, preferElevator: false },
      algorithm: "DIJKSTRA",
      view: "3d",
    });
  });

  it("drops invalid values instead of trusting them", () => {
    const params = parseNavigateParams(
      new URLSearchParams("building=abc&from=x1&to=l0&floor=-2&algorithm=bfs&view=4d"),
    );
    expect(params).toMatchObject({
      buildingId: null,
      from: null,
      to: null,
      floorId: null,
      preferences: null,
      algorithm: "ASTAR",
      view: "2d",
    });
    expect(parseEndpoint("l99999999999999999")).toBeNull();
  });

  it("round-trips and leaves out defaults", () => {
    const query = buildNavigateQuery({
      buildingId: 1,
      from: { kind: "location", id: 11 },
      to: null,
      floorId: null,
      preferences: { ...DEFAULT_PREFERENCES, preferElevator: true },
      algorithm: "ASTAR",
      view: "2d",
    });
    expect(query).toBe("building=1&from=l11&preferElevator=1");
    expect(navigateHref(1, { kind: "location", id: 31 })).toBe("/navigate?building=1&to=l31");
  });
});

describe("endpoints", () => {
  it("resolves locations and routable nodes, labelled for people", () => {
    expect(resolveEndpoint({ kind: "location", id: 31 }, BUILDING_MAP)).toEqual({
      endpoint: { kind: "location", id: 31 },
      nodeId: 203,
      locationId: 31,
      floorId: 2,
      label: "Networks Lab (201)",
    });
    expect(resolveEndpoint({ kind: "node", id: 101 }, BUILDING_MAP)?.label).toBe("Main Entrance");
    expect(resolveEndpoint({ kind: "node", id: 102 }, BUILDING_MAP)?.label).toBe("Main Hall (G01)");
  });

  it("rejects missing or unroutable endpoints (PRD FR-NAV-11)", () => {
    expect(resolveEndpoint({ kind: "location", id: 999 }, BUILDING_MAP)).toBeNull();
    // Node 104 is an elevator: not selectable and no location attached.
    expect(resolveEndpoint({ kind: "node", id: 104 }, BUILDING_MAP)).toBeNull();
    const elevator = BUILDING_MAP.nodes.find((node) => node.id === 104);
    expect(elevator && isRoutableNode(elevator, BUILDING_MAP.locations)).toBe(false);
  });

  it("opens on the URL floor, else the source's floor, else ground (DD6)", () => {
    const source = resolveEndpoint({ kind: "location", id: 31 }, BUILDING_MAP);
    expect(defaultFloorId(BUILDING_MAP.floors, 1, source)).toBe(1);
    expect(defaultFloorId(BUILDING_MAP.floors, 77, source)).toBe(2);
    expect(defaultFloorId(BUILDING_MAP.floors, null, null)).toBe(1);
  });
});

describe("session storage", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("wheelchair implies avoid stairs", () => {
    expect(
      effectivePreferences({
        wheelchairAccessible: true,
        avoidStairs: false,
        preferElevator: false,
      }),
    ).toEqual({ wheelchairAccessible: true, avoidStairs: true, preferElevator: false });
  });

  it("keeps preferences for the session and ignores corrupt values", () => {
    expect(readSessionPreferences()).toBeNull();
    writeSessionPreferences({
      wheelchairAccessible: true,
      avoidStairs: true,
      preferElevator: false,
    });
    expect(readSessionPreferences()?.wheelchairAccessible).toBe(true);
    window.sessionStorage.setItem("nexus.preferences", "{not json");
    expect(readSessionPreferences()).toBeNull();
  });

  it("remembers recent places per building, newest first, without duplicates", () => {
    rememberRecentPlace(1, 11);
    rememberRecentPlace(1, 31);
    rememberRecentPlace(1, 11);
    expect(readRecentPlaces(1)).toEqual([11, 31]);
    expect(readRecentPlaces(2)).toEqual([]);
  });
});
