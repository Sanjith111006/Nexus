import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { useRoute } from "@/hooks/useRoute";
import { FOUND_ROUTE, noRoute } from "../support/buildingMap";
import { jsonResponse, mockFetch, problem } from "../support/fetch";

const REQUEST = { buildingId: 1, sourceNodeId: 102, destinationNodeId: 203 } as const;

function sentBody(fetchMock: ReturnType<typeof mockFetch>, call: number): Record<string, unknown> {
  return JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body)) as Record<string, unknown>;
}

describe("useRoute", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("goes idle → loading → success and draws a found route", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: FOUND_ROUTE }));
    const { result } = renderHook(() => useRoute());
    expect(result.current.state.status).toBe("idle");

    let response: unknown;
    await act(async () => {
      response = await result.current.request(REQUEST, { inputKey: "a" });
    });
    expect(response).toEqual(FOUND_ROUTE);
    expect(result.current.state).toMatchObject({ status: "success", meta: { inputKey: "a" } });
    expect(result.current.drawnRoute).toEqual(FOUND_ROUTE);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/navigation/route");
    expect(sentBody(fetchMock, 0).previousRouteId).toBeNull();
  });

  it("sends the previous route ID so the server replaces it (API.md N2)", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ body: FOUND_ROUTE }))
      .mockResolvedValueOnce(jsonResponse({ body: noRoute("UNREACHABLE") }));
    const { result } = renderHook(() => useRoute());
    await act(async () => {
      await result.current.request(REQUEST, { inputKey: "a" });
    });
    await act(async () => {
      await result.current.request(REQUEST, { inputKey: "b" });
    });
    expect(sentBody(fetchMock, 1).previousRouteId).toBe(FOUND_ROUTE.routeId);
    // NO_ROUTE is a result, not an error, and never draws a partial route.
    expect(result.current.state.status).toBe("success");
    expect(result.current.drawnRoute).toBeNull();
  });

  it("keeps the previous route visible while loading and after a failure", async () => {
    let resolveSecond: (value: Response) => void = () => undefined;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ body: FOUND_ROUTE }))
      .mockReturnValueOnce(new Promise((resolve) => (resolveSecond = resolve)));
    const { result } = renderHook(() => useRoute());
    await act(async () => {
      await result.current.request(REQUEST, { inputKey: "a" });
    });
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.request(REQUEST, { inputKey: "b" });
    });
    expect(result.current.state.status).toBe("loading");
    expect(result.current.drawnRoute).toEqual(FOUND_ROUTE);

    await act(async () => {
      resolveSecond(problem(500, "INTERNAL_ERROR"));
      await pending;
    });
    expect(result.current.state).toMatchObject({ status: "error", previous: FOUND_ROUTE });
  });

  it("retries the last request", async () => {
    fetchMock
      .mockResolvedValueOnce(problem(500, "INTERNAL_ERROR"))
      .mockResolvedValueOnce(jsonResponse({ body: FOUND_ROUTE }));
    const { result } = renderHook(() => useRoute());
    await act(async () => {
      await result.current.request(REQUEST, { inputKey: "a" });
    });
    expect(result.current.state.status).toBe("error");
    await act(async () => {
      result.current.retry();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current.state.status).toBe("success"));
  });
});
