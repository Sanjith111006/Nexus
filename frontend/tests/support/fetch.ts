import { vi } from "vitest";

export interface MockResponseInit {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

export function jsonResponse({
  status = 200,
  body,
  headers = {},
}: MockResponseInit = {}): Response {
  const isProblem = status >= 400;
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": isProblem ? "application/problem+json" : "application/json",
      ...headers,
    },
  });
}

export function problem(status: number, code: string, detail = "Problem detail.", extra = {}) {
  return jsonResponse({
    status,
    body: {
      type: `https://nexus.app/problems/${code.toLowerCase()}`,
      title: "Problem",
      status,
      detail,
      code,
      requestId: "req-123",
      ...extra,
    },
  });
}

/** Replaces global fetch; returns the mock so tests can queue responses and inspect calls. */
export function mockFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function requestHeaders(call: Parameters<typeof fetch>): Record<string, string> {
  const init = call[1];
  return (init?.headers ?? {}) as Record<string, string>;
}
