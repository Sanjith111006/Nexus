import { apiRequest } from "./client";
import type {
  AlgorithmInfo,
  AlgorithmListResponse,
  CompareRequest,
  CompareResponse,
  RouteRequest,
  RouteResponse,
} from "./types";

/** API.md §6.3 N1. */
export async function listAlgorithms(signal?: AbortSignal): Promise<readonly AlgorithmInfo[]> {
  const response = await apiRequest<AlgorithmListResponse>(
    "/navigation/algorithms",
    signal ? { signal } : {},
  );
  return response.items;
}

/**
 * API.md §6.3 N2. `NO_ROUTE` is a normal 200 result. Retried once on a network error only
 * (API.md §13.3): a duplicate is replaced via `previousRouteId` or expires.
 */
export function requestRoute(request: RouteRequest, signal?: AbortSignal): Promise<RouteResponse> {
  return apiRequest<RouteResponse>("/navigation/route", {
    method: "POST",
    body: request,
    retry: "networkOnly",
    ...(signal ? { signal } : {}),
  });
}

/** API.md §6.3 N3 — both algorithms on the same inputs. */
export function compareAlgorithms(
  request: CompareRequest,
  signal?: AbortSignal,
): Promise<CompareResponse> {
  return apiRequest<CompareResponse>("/navigation/compare", {
    method: "POST",
    body: request,
    retry: "networkOnly",
    ...(signal ? { signal } : {}),
  });
}
