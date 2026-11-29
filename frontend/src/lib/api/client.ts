import {
  ApiError,
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
  apiErrorFromResponse,
} from "./errors";
import { reportServerReachable, reportServerUnreachable } from "./reachability";

/**
 * The single fetch wrapper used by every API call (ARCHITECTURE.md §4.3, API.md §2, §13.3).
 * Components never call `fetch` directly; they call the per-resource modules in `lib/api/`.
 */

export const API_BASE_PATH = "/api";
export const REQUEST_TIMEOUT_MS = 10_000;
export const RETRY_DELAY_MS = 2_000;
/** ARCHITECTURE.md §7.3: required on every state-changing request. */
export const CSRF_HEADER = { name: "X-Requested-With", value: "nexus" } as const;

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * API.md §13.3 automatic retry policy:
 * - `read`: once after 2 s on network error, 502, 503 or 504 (default for GET).
 * - `networkOnly`: once on network error only — route/compare requests and idempotent closures.
 * - `none`: never (default for other writes; the user retries).
 */
export type RetryPolicy = "read" | "networkOnly" | "none";

type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
  readonly retry?: RetryPolicy;
  /**
   * When true (default), a `401 UNAUTHENTICATED` calls the registered handler, which clears the
   * current user and sends them to login (PRD §10.1). `/auth/me` turns this off: a 401 there
   * simply means "guest".
   */
  readonly handleUnauthenticated?: boolean;
}

type UnauthenticatedHandler = () => void;
let unauthenticatedHandler: UnauthenticatedHandler | null = null;

/** Registered once by `CurrentUserProvider`. */
export function setUnauthenticatedHandler(handler: UnauthenticatedHandler | null): void {
  unauthenticatedHandler = handler;
}

const STATE_CHANGING: ReadonlySet<HttpMethod> = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function buildUrl(path: string, query: ApiRequestOptions["query"]): string {
  const url = `${API_BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) {
    return url;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined) {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return search.length > 0 ? `${url}?${search}` : url;
}

function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function shouldRetry(policy: RetryPolicy, error: ApiError): boolean {
  switch (policy) {
    case "none":
      return false;
    case "networkOnly":
      return error.isNetworkError;
    case "read":
      return error.isNetworkError || [502, 503, 504].includes(error.status);
  }
}

/** One attempt with its own 10 s timeout, linked to the caller's abort signal. */
async function attempt(url: string, init: RequestInit, callerSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort(callerSignal?.reason);
  callerSignal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await readBody(response);
    return { response, body };
  } catch (cause) {
    if (callerSignal?.aborted) {
      throw cause;
    }
    if (timedOut) {
      throw new ApiError({
        status: 0,
        code: null,
        message: TIMEOUT_ERROR_MESSAGE,
        isTimeout: true,
      });
    }
    throw new ApiError({
      status: 0,
      code: null,
      message: NETWORK_ERROR_MESSAGE,
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", forwardAbort);
  }
}

/**
 * Calls `/api{path}` and resolves with the parsed JSON body (`undefined` for 204).
 * Rejects with `ApiError` on any failure, or with the caller's abort reason if aborted.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const policy = options.retry ?? (method === "GET" ? "read" : "none");
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (STATE_CHANGING.has(method)) {
    headers[CSRF_HEADER.name] = CSRF_HEADER.value;
  }
  const init: RequestInit = {
    method,
    headers,
    credentials: "include",
    cache: "no-store",
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  };
  const url = buildUrl(path, options.query);

  let retried = false;
  for (;;) {
    try {
      const { response, body } = await attempt(url, init, options.signal);
      if (response.ok) {
        reportServerReachable();
        return body as T;
      }
      throw apiErrorFromResponse(response.status, body, response.headers);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }
      if (!retried && shouldRetry(policy, error)) {
        retried = true;
        await wait(RETRY_DELAY_MS, options.signal);
        continue;
      }
      if (error.isServerUnreachable) {
        reportServerUnreachable();
      } else {
        reportServerReachable();
      }
      if (
        error.code === "UNAUTHENTICATED" &&
        options.handleUnauthenticated !== false &&
        unauthenticatedHandler
      ) {
        unauthenticatedHandler();
      }
      throw error;
    }
  }
}
