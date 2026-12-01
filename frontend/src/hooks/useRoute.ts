"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, GENERIC_ERROR_MESSAGE, isApiError } from "@/lib/api/errors";
import { requestRoute } from "@/lib/api/navigation";
import type { RouteRequest, RouteResponse } from "@/lib/api/types";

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

  let drawnRoute: RouteResponse | null = null;
  if (state.status === "success") {
    drawnRoute = hasPath(state.response) ? state.response : null;
  } else if (state.status === "loading" || state.status === "error") {
    drawnRoute = state.previous;
  }

  return { state, drawnRoute, request, retry, reset };
}
