"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, GENERIC_ERROR_MESSAGE, isApiError } from "@/lib/api/errors";
import { requestRoute } from "@/lib/api/navigation";
import type { RouteRequest, RouteResponse } from "@/lib/api/types";
import type { RouteUpdateMessage, RouteUpdateNoRouteReason } from "@/lib/realtime/types";

/**
 * Route calculation state for Navigate (IMPLEMENTATION_PLAN T12.6). The server is the only
 * place routes are computed (AGENTS.md §0 rule 3); this hook only sends requests and tracks
 * the answer.
 *
 * `inputKey` identifies the inputs a result belongs to, so the page can mark the route out of
 * date when inputs change instead of recalculating automatically (DESIGN.md DD4).
 */
export interface RouteRequestMeta {
  readonly inputKey: string;
  /** "Show route with stairs" after NO_ACCESSIBLE_ROUTE: preferences were relaxed on purpose. */
  readonly relaxed?: boolean;
}

/** What a live reroute did to the route on screen (API.md §7.3, DESIGN.md §8.3). */
export type RouteLiveUpdate =
  | {
      readonly kind: "REROUTED";
      readonly causeEdgeId: number;
      readonly causeLabel: string | null;
      /** The replaced route, ghosted briefly (DESIGN.md §9.6). */
      readonly previous: RouteResponse;
    }
  | {
      readonly kind: "NO_ROUTE";
      readonly reason: RouteUpdateNoRouteReason;
      readonly causeEdgeId: number;
      readonly causeLabel: string | null;
      /** The now-blocked route, kept inactive with the blocked part marked. */
      readonly previous: RouteResponse;
    };

export type RouteState =
  | { readonly status: "idle" }
  | {
      readonly status: "loading";
      readonly meta: RouteRequestMeta;
      /** Last found route, drawn inactive while the new one is calculated (DESIGN.md §8.3). */
      readonly previous: RouteResponse | null;
    }
  | {
      readonly status: "success";
      readonly meta: RouteRequestMeta;
      readonly response: RouteResponse;
      /** Set when the server rerouted (or could not reroute) this route after a closure. */
      readonly liveUpdate?: RouteLiveUpdate;
    }
  | {
      readonly status: "error";
      readonly meta: RouteRequestMeta;
      readonly error: ApiError;
      readonly previous: RouteResponse | null;
    };

export interface UseRoute {
  readonly state: RouteState;
  /** The route currently drawn on the map, if any (a `FOUND` result with a path). */
  readonly drawnRoute: RouteResponse | null;
  /** Resolves with the response, or `null` if it failed or was superseded by a newer request. */
  readonly request: (
    request: Omit<RouteRequest, "previousRouteId">,
    meta: RouteRequestMeta,
  ) => Promise<RouteResponse | null>;
  readonly retry: () => void;
  readonly reset: () => void;
  /** Applies a `/topic/routes/{routeId}` message for the route on screen. */
  readonly applyLiveUpdate: (message: RouteUpdateMessage) => void;
}

function hasPath(response: RouteResponse | null): response is RouteResponse {
  return (
    response !== null &&
    response.status === "FOUND" &&
    !response.alreadyAtDestination &&
    response.nodeIds.length > 0
  );
}

function toApiError(error: unknown): ApiError {
  return isApiError(error)
    ? error
    : new ApiError({ status: 0, code: null, message: GENERIC_ERROR_MESSAGE });
}

export function useRoute(): UseRoute {
  const [state, setState] = useState<RouteState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{
    request: Omit<RouteRequest, "previousRouteId">;
    meta: RouteRequestMeta;
  } | null>(null);
  // The active route on the server, replaced by the next request (API.md N2 `previousRouteId`).
  const activeRouteIdRef = useRef<string | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const request = useCallback<UseRoute["request"]>((routeRequest, meta) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    lastRequestRef.current = { request: routeRequest, meta };

    setState((current) => ({
      status: "loading",
      meta,
      previous:
        current.status === "success"
          ? hasPath(current.response)
            ? current.response
            : null
          : current.status === "idle"
            ? null
            : current.previous,
    }));

    return requestRoute(
      { ...routeRequest, previousRouteId: activeRouteIdRef.current },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return null;
        activeRouteIdRef.current = response.routeId;
        setState({ status: "success", meta, response });
        return response;
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return null;
        setState((current) => ({
          status: "error",
          meta,
          error: toApiError(error),
          previous: current.status === "loading" ? current.previous : null,
        }));
        return null;
      });
  }, []);

  const retry = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) void request(last.request, last.meta);
  }, [request]);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    lastRequestRef.current = null;
    setState({ status: "idle" });
  }, []);

  const applyLiveUpdate = useCallback<UseRoute["applyLiveUpdate"]>((message) => {
    setState((current) => {
      if (current.status !== "success" || !hasPath(current.response)) return current;
      const previous = current.response;
      if (message.type === "REROUTED") {
        // The reroute is a new active route with a new ID (API.md §6.4 X5).
        activeRouteIdRef.current = message.route.routeId;
        return {
          status: "success",
          meta: current.meta,
          response: message.route,
          liveUpdate: {
            kind: "REROUTED",
            causeEdgeId: message.causeEdgeId,
            causeLabel: message.causeLabel,
            previous,
          },
        };
      }
      // The server removed the route; the next request must not try to replace it.
      activeRouteIdRef.current = null;
      return {
        ...current,
        liveUpdate: {
          kind: "NO_ROUTE",
          reason: message.reason,
          causeEdgeId: message.causeEdgeId,
          causeLabel: message.causeLabel,
          previous,
        },
      };
    });
  }, []);

  let drawnRoute: RouteResponse | null = null;
  if (state.status === "success") {
    drawnRoute =
      hasPath(state.response) && state.liveUpdate?.kind !== "NO_ROUTE" ? state.response : null;
  } else if (state.status === "loading" || state.status === "error") {
    drawnRoute = state.previous;
  }

  return { state, drawnRoute, request, retry, reset, applyLiveUpdate };
}
