/**
 * Typed API errors (ARCHITECTURE.md §13.2). Every failed call becomes an `ApiError`;
 * components never see raw responses, stack traces or 500 details.
 */

/** API.md §4.3 — the complete list of backend error codes. */
export const API_ERROR_CODES = [
  "MALFORMED_REQUEST",
  "INVALID_PARAMETER",
  "UNAUTHENTICATED",
  "INVALID_CREDENTIALS",
  "FORBIDDEN",
  "CSRF_HEADER_MISSING",
  "NOT_FOUND",
  "EMAIL_TAKEN",
  "VERSION_CONFLICT",
  "HAS_DEPENDENTS",
  "DUPLICATE",
  "VALIDATION_FAILED",
  "GRAPH_RULE_VIOLATION",
  "INVALID_ROUTE_REQUEST",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

/** Shown for 5xx, unknown bodies and anything not safe to display (PRD §10.1). */
export const GENERIC_ERROR_MESSAGE = "Something went wrong.";
export const NETWORK_ERROR_MESSAGE = "Can't reach NEXUS servers. Check your connection.";
export const TIMEOUT_ERROR_MESSAGE = "Couldn't reach NEXUS. Try again.";

interface ApiErrorInit {
  readonly status: number;
  readonly code: ApiErrorCode | null;
  readonly message: string;
  readonly fieldErrors?: readonly FieldError[];
  readonly requestId?: string | null;
  readonly details?: Readonly<Record<string, unknown>> | null;
  readonly retryAfterSeconds?: number | null;
  readonly isNetworkError?: boolean;
  readonly isTimeout?: boolean;
}

export class ApiError extends Error {
  /** HTTP status; 0 for network errors and timeouts. */
  readonly status: number;
  readonly code: ApiErrorCode | null;
  readonly fieldErrors: readonly FieldError[];
  readonly requestId: string | null;
  readonly details: Readonly<Record<string, unknown>> | null;
  readonly retryAfterSeconds: number | null;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? [];
    this.requestId = init.requestId ?? null;
    this.details = init.details ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    this.isNetworkError = init.isNetworkError ?? false;
    this.isTimeout = init.isTimeout ?? false;
  }

  /** The backend could not be reached at all (offline, proxy 502/504, 503). */
  get isServerUnreachable(): boolean {
    return (
      this.isNetworkError ||
      this.isTimeout ||
      this.status === 502 ||
      this.status === 503 ||
      this.status === 504
    );
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && (API_ERROR_CODES as readonly string[]).includes(value);
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) =>
    isRecord(entry) && typeof entry.field === "string" && typeof entry.message === "string"
      ? [{ field: entry.field, message: entry.message }]
      : [],
  );
}

function parseRetryAfter(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const seconds = Number.parseInt(header, 10);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

/**
 * Builds an `ApiError` from a non-2xx response body (RFC 9457 Problem Details, API.md §4.1).
 * Tolerates missing or non-JSON bodies, e.g. a proxy's 502 page.
 */
export function apiErrorFromResponse(
  status: number,
  body: unknown,
  headers: Pick<Headers, "get">,
): ApiError {
  const problem = isRecord(body) ? body : {};
  const code = isApiErrorCode(problem.code) ? problem.code : null;
  const requestId =
    typeof problem.requestId === "string" ? problem.requestId : headers.get("X-Request-Id");
  const detail = typeof problem.detail === "string" ? problem.detail.trim() : "";
  const isServerError = status >= 500;

  let message = GENERIC_ERROR_MESSAGE;
  if (status === 502 || status === 504) {
    message = NETWORK_ERROR_MESSAGE;
  } else if (!isServerError && detail.length > 0) {
    // 4xx `detail` is documented as safe to show users (API.md §4.1); 5xx detail never is.
    message = detail;
  }

  return new ApiError({
    status,
    code,
    message,
    fieldErrors: parseFieldErrors(problem.errors),
    requestId,
    details: isRecord(problem.details) ? problem.details : null,
    retryAfterSeconds: parseRetryAfter(headers.get("Retry-After")),
  });
}
