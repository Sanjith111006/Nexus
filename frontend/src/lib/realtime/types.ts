import type { NoRouteReason, RouteResponse } from "@/lib/api/types";

/**
 * STOMP message types — hand-written mirror of API.md §7.3 (IC5). OpenAPI does not cover
 * STOMP, so this file is the frontend's single copy of these shapes (AGENTS.md §7.1).
 * Change only together with API.md §7 and with Person 2's and Person 4's approval.
 */

/** API.md §7.1: the only two destinations clients may subscribe to. */
export function buildingStatusTopic(buildingId: number): string {
  return `/topic/buildings/${buildingId}/status`;
}

export function routeTopic(routeId: string): string {
  return `/topic/routes/${routeId}`;
}

interface MessageBase {
  /** ISO-8601 UTC. */
  readonly sentAt: string;
}

/* ------------------------------- /topic/buildings/{id}/status ------------------------------ */

/** After C1 block, C2 unblock or C3 availability. */
export interface EdgeStatusChangedMessage extends MessageBase {
  readonly type: "EDGE_STATUS_CHANGED";
  readonly edgeId: number;
  readonly blocked: boolean;
  readonly available: boolean;
  readonly blockedReason: string | null;
}

/** After any admin data write for the building; clients re-fetch `/map`. */
export interface GraphChangedMessage extends MessageBase {
  readonly type: "GRAPH_CHANGED";
}

export type BuildingStatusMessage = EdgeStatusChangedMessage | GraphChangedMessage;

/* ---------------------------------- /topic/routes/{routeId} -------------------------------- */

/** A closure hit the route and a new one was found; it carries a **new** `routeId`. */
export interface ReroutedMessage extends MessageBase {
  readonly type: "REROUTED";
  readonly route: RouteResponse;
  readonly causeEdgeId: number;
  readonly causeLabel: string | null;
}

export type RouteUpdateNoRouteReason = NoRouteReason | "RECALCULATION_FAILED";

/** No alternative exists (or recalculation failed); the active route has been removed. */
export interface RouteNoRouteMessage extends MessageBase {
  readonly type: "NO_ROUTE";
  readonly reason: RouteUpdateNoRouteReason;
  readonly causeEdgeId: number;
  readonly causeLabel: string | null;
}

export type RouteUpdateMessage = ReroutedMessage | RouteNoRouteMessage;

/* ------------------------------------------ Parsing ---------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

const ROUTE_NO_ROUTE_REASONS: readonly RouteUpdateNoRouteReason[] = [
  "UNREACHABLE",
  "NO_ACCESSIBLE_ROUTE",
  "RECALCULATION_FAILED",
];

/**
 * Validates a building-status frame body. Frames come from the network, so anything that does
 * not match the contract is dropped (`null`) rather than trusted.
 */
export function parseBuildingStatusMessage(body: string): BuildingStatusMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return null;
  }
  if (!isRecord(data) || typeof data.sentAt !== "string") return null;
  if (data.type === "GRAPH_CHANGED") {
    return { type: "GRAPH_CHANGED", sentAt: data.sentAt };
  }
  if (
    data.type === "EDGE_STATUS_CHANGED" &&
    typeof data.edgeId === "number" &&
    typeof data.blocked === "boolean" &&
    typeof data.available === "boolean" &&
    isNullableString(data.blockedReason)
  ) {
    return {
      type: "EDGE_STATUS_CHANGED",
      sentAt: data.sentAt,
      edgeId: data.edgeId,
      blocked: data.blocked,
      available: data.available,
      blockedReason: data.blockedReason,
    };
  }
  return null;
}

/** Validates a route-update frame body (see `parseBuildingStatusMessage`). */
export function parseRouteUpdateMessage(body: string): RouteUpdateMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return null;
  }
  if (
    !isRecord(data) ||
    typeof data.sentAt !== "string" ||
    typeof data.causeEdgeId !== "number" ||
    !isNullableString(data.causeLabel)
  ) {
    return null;
  }
  if (
    data.type === "REROUTED" &&
    isRecord(data.route) &&
    typeof data.route.routeId === "string" &&
    data.route.status === "FOUND"
  ) {
    return {
      type: "REROUTED",
      sentAt: data.sentAt,
      // The route body follows the N2 contract, validated server-side.
      route: data.route as unknown as RouteResponse,
      causeEdgeId: data.causeEdgeId,
      causeLabel: data.causeLabel,
    };
  }
  if (
    data.type === "NO_ROUTE" &&
    ROUTE_NO_ROUTE_REASONS.includes(data.reason as RouteUpdateNoRouteReason)
  ) {
    return {
      type: "NO_ROUTE",
      sentAt: data.sentAt,
      reason: data.reason as RouteUpdateNoRouteReason,
      causeEdgeId: data.causeEdgeId,
      causeLabel: data.causeLabel,
    };
  }
  return null;
}
