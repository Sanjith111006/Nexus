"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, GENERIC_ERROR_MESSAGE, isApiError } from "@/lib/api/errors";
import { onRetryRequested } from "@/lib/api/reachability";

/**
 * The shared `{ data, status, error, retry }` hook pattern (ARCHITECTURE.md §4.3). Every data
 * hook returns this shape so components render DESIGN.md §8 states the same way everywhere.
 */
export type ResourceStatus = "idle" | "loading" | "success" | "error";

export interface ApiResource<T> {
  readonly data: T | null;
  readonly status: ResourceStatus;
  readonly error: ApiError | null;
  /** Re-runs the request. Existing data stays visible while it reloads (DESIGN.md §8.2). */
  readonly retry: () => void;
}

export type ResourceFetcher<T> = (signal: AbortSignal) => Promise<T>;

type Settled<T> =
  | { readonly key: string; readonly attempt: number; readonly status: "success"; readonly data: T }
  | {
      readonly key: string;
      readonly attempt: number;
      readonly status: "error";
      readonly data: T | null;
      readonly error: ApiError;
    };

function toApiError(error: unknown): ApiError {
  return isApiError(error)
    ? error
    : new ApiError({ status: 0, code: null, message: GENERIC_ERROR_MESSAGE });
}

/**
 * Runs `fetcher` whenever `key` changes. Pass `key = null` to stay idle (e.g. no building
 * chosen yet). The latest `fetcher` is always used, so it need not be memoised.
 */
export function useApiResource<T>(key: string | null, fetcher: ResourceFetcher<T>): ApiResource<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const retry = useCallback(() => {
    setAttempt((count) => count + 1);
  }, []);

  useEffect(() => {
    if (key === null) {
      return;
    }
    const controller = new AbortController();
    fetcherRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSettled({ key, attempt, status: "success", data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSettled((previous) => ({
            key,
            attempt,
            status: "error",
            data: previous?.key === key ? previous.data : null,
            error: toApiError(error),
          }));
        }
      });
    return () => controller.abort();
  }, [key, attempt]);

  const isCurrent = settled !== null && settled.key === key && settled.attempt === attempt;
  const status: ResourceStatus = key === null ? "idle" : isCurrent ? settled.status : "loading";

  // Let the global "Can't reach NEXUS servers" banner retry this request too (PRD §10.1).
  useEffect(() => {
    if (status !== "error") {
      return;
    }
    return onRetryRequested(retry);
  }, [status, retry]);

  if (key === null) {
    return { data: null, status, error: null, retry };
  }
  // Data from the same key stays visible while reloading; another key's data never leaks in.
  const data = settled !== null && settled.key === key ? settled.data : null;
  const error = isCurrent && settled.status === "error" ? settled.error : null;
  return { data, status, error, retry };
}
