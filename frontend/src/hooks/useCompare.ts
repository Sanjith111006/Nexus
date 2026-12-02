"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, GENERIC_ERROR_MESSAGE, isApiError } from "@/lib/api/errors";
import { compareAlgorithms } from "@/lib/api/navigation";
import type { CompareRequest, CompareResponse } from "@/lib/api/types";

export type CompareState =
  | { readonly status: "idle" }
  | { readonly status: "loading"; readonly previous: CompareResponse | null }
  | { readonly status: "success"; readonly response: CompareResponse }
  | { readonly status: "error"; readonly error: ApiError };

export interface UseCompare {
  readonly state: CompareState;
  readonly run: (request: CompareRequest) => void;
  readonly retry: () => void;
}

/** N3 algorithm comparison, run on demand (IMPLEMENTATION_PLAN T18.1). */
export function useCompare(): UseCompare {
  const [state, setState] = useState<CompareState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);
  const lastRef = useRef<CompareRequest | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = useCallback((request: CompareRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    lastRef.current = request;
    setState((current) => ({
      status: "loading",
      previous: current.status === "success" ? current.response : null,
    }));
    compareAlgorithms(request, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setState({ status: "success", response });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          error: isApiError(error)
            ? error
            : new ApiError({ status: 0, code: null, message: GENERIC_ERROR_MESSAGE }),
        });
      });
  }, []);

  const retry = useCallback(() => {
    if (lastRef.current) run(lastRef.current);
  }, [run]);

  return { state, run, retry };
}
