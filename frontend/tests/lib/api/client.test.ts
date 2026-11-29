import { afterEach, beforeEach, vi } from "vitest";
import {
  REQUEST_TIMEOUT_MS,
  RETRY_DELAY_MS,
  apiRequest,
  setUnauthenticatedHandler,
} from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { isServerReachable, reportServerReachable } from "@/lib/api/reachability";
import { jsonResponse, mockFetch, problem, requestHeaders } from "../../support/fetch";

describe("apiRequest", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    reportServerReachable();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    setUnauthenticatedHandler(null);
  });

  it("calls /api with credentials and query parameters, skipping empty values", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: { items: [] } }));
    const result = await apiRequest("/locations/search", {
      query: { buildingId: 1, q: "lab", type: undefined },
    });
    expect(result).toEqual({ items: [] });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/locations/search?buildingId=1&q=lab");
    expect(init?.credentials).toBe("include");
  });

  it("adds the CSRF header to state-changing requests only", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ body: {} }));
    await apiRequest("/buildings");
    await apiRequest("/auth/login", { method: "POST", body: { email: "a", password: "b" } });
    const [getCall, postCall] = fetchMock.mock.calls;
    expect(getCall && requestHeaders(getCall)["X-Requested-With"]).toBeUndefined();
    expect(postCall && requestHeaders(postCall)["X-Requested-With"]).toBe("nexus");
    expect(postCall && requestHeaders(postCall)["Content-Type"]).toBe("application/json");
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiRequest("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("rejects with a typed ApiError for problem responses", async () => {
    fetchMock.mockResolvedValueOnce(problem(409, "EMAIL_TAKEN", "Email already registered."));
    const error = await apiRequest("/auth/register", { method: "POST", body: {} }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("EMAIL_TAKEN");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a GET once after 2 s on 503, then succeeds", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(problem(503, "SERVICE_UNAVAILABLE"))
      .mockResolvedValueOnce(jsonResponse({ body: { ok: true } }));
    const pending = apiRequest("/buildings");
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    await expect(pending).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never retries a 4xx", async () => {
    fetchMock.mockResolvedValue(problem(404, "NOT_FOUND"));
    await expect(apiRequest("/buildings/9/map")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry other writes, and marks the server unreachable on network failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(apiRequest("/admin/floors", { method: "POST", body: {} })).rejects.toMatchObject({
      isNetworkError: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isServerReachable()).toBe(false);
  });

  it("retries networkOnly requests on network errors but not on 503", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(problem(503, "SERVICE_UNAVAILABLE"));
    const pending = apiRequest("/navigation/route", {
      method: "POST",
      body: {},
      retry: "networkOnly",
    }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    const error = await pending;
    expect((error as ApiError).status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("times out after 10 s", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted")));
        }),
    );
    const pending = apiRequest("/auth/login", { method: "POST", body: {} }).catch(
      (e: unknown) => e,
    );
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    const error = await pending;
    expect((error as ApiError).isTimeout).toBe(true);
  });

  it("calls the unauthenticated handler on 401 UNAUTHENTICATED, unless disabled", async () => {
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    fetchMock.mockImplementation(async () => problem(401, "UNAUTHENTICATED"));

    await expect(apiRequest("/admin/buildings")).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);

    await expect(apiRequest("/auth/me", { handleUnauthenticated: false })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not treat wrong credentials as an expired session", async () => {
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    fetchMock.mockResolvedValue(problem(401, "INVALID_CREDENTIALS"));
    await expect(apiRequest("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("rethrows the caller's abort without wrapping it", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    const pending = apiRequest("/buildings", { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});
