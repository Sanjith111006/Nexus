import {
  buildingStatusTopic,
  parseBuildingStatusMessage,
  parseRouteUpdateMessage,
  routeTopic,
} from "@/lib/realtime/types";
import { FOUND_ROUTE } from "../../support/buildingMap";

const SENT_AT = "2026-12-01T10:00:00Z";

describe("real-time message contract (API.md §7.3)", () => {
  it("builds the two allowed topics", () => {
    expect(buildingStatusTopic(1)).toBe("/topic/buildings/1/status");
    expect(routeTopic("abc")).toBe("/topic/routes/abc");
  });

  it("parses building status messages", () => {
    expect(
      parseBuildingStatusMessage(
        JSON.stringify({
          type: "EDGE_STATUS_CHANGED",
          sentAt: SENT_AT,
          edgeId: 504,
          blocked: true,
          available: true,
          blockedReason: "Cleaning",
        }),
      ),
    ).toEqual({
      type: "EDGE_STATUS_CHANGED",
      sentAt: SENT_AT,
      edgeId: 504,
      blocked: true,
      available: true,
      blockedReason: "Cleaning",
    });
    expect(
      parseBuildingStatusMessage(JSON.stringify({ type: "GRAPH_CHANGED", sentAt: SENT_AT })),
    ).toEqual({
      type: "GRAPH_CHANGED",
      sentAt: SENT_AT,
    });
  });

  it("parses route updates, including a new route ID on REROUTED", () => {
    const rerouted = parseRouteUpdateMessage(
      JSON.stringify({
        type: "REROUTED",
        sentAt: SENT_AT,
        route: FOUND_ROUTE,
        causeEdgeId: 504,
        causeLabel: "Corridor C",
      }),
    );
    expect(rerouted?.type === "REROUTED" && rerouted.route.routeId).toBe(FOUND_ROUTE.routeId);
    expect(
      parseRouteUpdateMessage(
        JSON.stringify({
          type: "NO_ROUTE",
          sentAt: SENT_AT,
          reason: "RECALCULATION_FAILED",
          causeEdgeId: 504,
          causeLabel: null,
        }),
      ),
    ).toMatchObject({ type: "NO_ROUTE", reason: "RECALCULATION_FAILED" });
  });

  it.each([
    "not json",
    JSON.stringify({ type: "EDGE_STATUS_CHANGED", sentAt: SENT_AT, edgeId: "504" }),
    JSON.stringify({ type: "SOMETHING_ELSE", sentAt: SENT_AT }),
    JSON.stringify({ type: "GRAPH_CHANGED" }),
  ])("drops building frames that break the contract: %s", (body) => {
    expect(parseBuildingStatusMessage(body)).toBeNull();
  });

  it("drops route frames that break the contract", () => {
    expect(
      parseRouteUpdateMessage(
        JSON.stringify({
          type: "NO_ROUTE",
          sentAt: SENT_AT,
          reason: "NOPE",
          causeEdgeId: 1,
          causeLabel: null,
        }),
      ),
    ).toBeNull();
    expect(
      parseRouteUpdateMessage(
        JSON.stringify({
          type: "REROUTED",
          sentAt: SENT_AT,
          route: {},
          causeEdgeId: 1,
          causeLabel: null,
        }),
      ),
    ).toBeNull();
  });
});
