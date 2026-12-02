import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { LiveIndicator } from "@/components/feedback/LiveIndicator";
import { ROUTE_MESSAGES, RoutePanel, reroutedMessage } from "@/components/navigation/RoutePanel";
import { applyEdgePatches } from "@/hooks/useLiveBuildingMap";
import { useRoute } from "@/hooks/useRoute";
import * as connection from "@/lib/realtime/connection";
import { BUILDING_MAP, FOUND_ROUTE } from "../support/buildingMap";
import { jsonResponse, mockFetch } from "../support/fetch";

describe("applyEdgePatches (T17.3)", () => {
  it("applies status events newer than the map payload only", () => {
    const patches = new Map([
      [
        501,
        { blocked: true, available: true, blockedReason: "Spill", sentAt: "2026-12-01T10:05:00Z" },
      ],
      [
        502,
        { blocked: true, available: true, blockedReason: "Old", sentAt: "2026-12-01T09:00:00Z" },
      ],
    ]);
    const patched = applyEdgePatches(BUILDING_MAP, patches);
    expect(patched.edges.find((edge) => edge.id === 501)).toMatchObject({
      blocked: true,
      blockedReason: "Spill",
    });
    expect(patched.edges.find((edge) => edge.id === 502)?.blocked).toBe(false);
    expect(applyEdgePatches(BUILDING_MAP, new Map())).toBe(BUILDING_MAP);
  });
});

describe("useRoute live updates (T17.4)", () => {
  let fetchMock: ReturnType<typeof mockFetch>;
  beforeEach(() => {
    fetchMock = mockFetch();
    fetchMock.mockImplementation(async () => jsonResponse({ body: FOUND_ROUTE }));
  });
  afterEach(() => vi.unstubAllGlobals());

  async function withRoute() {
    const hook = renderHook(() => useRoute());
    await act(async () => {
      await hook.result.current.request(
        { buildingId: 1, sourceNodeId: 102, destinationNodeId: 203 },
        { inputKey: "k" },
      );
    });
    return hook;
  }

  it("replaces the route on REROUTED and remembers the old one", async () => {
    const { result } = await withRoute();
    const rerouted = { ...FOUND_ROUTE, routeId: "new-route", distanceMeters: 60 };
    act(() =>
      result.current.applyLiveUpdate({
        type: "REROUTED",
        sentAt: "x",
        route: rerouted,
        causeEdgeId: 503,
        causeLabel: "Corridor B",
      }),
    );
    expect(result.current.drawnRoute?.routeId).toBe("new-route");
    expect(result.current.state).toMatchObject({
      status: "success",
      liveUpdate: { kind: "REROUTED", previous: FOUND_ROUTE },
    });

    // The next request replaces the rerouted route on the server.
    await act(async () => {
      await result.current.request(
        { buildingId: 1, sourceNodeId: 102, destinationNodeId: 203 },
        { inputKey: "k" },
      );
    });
    expect(JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body)).previousRouteId).toBe(
      "new-route",
    );
  });

  it("stops drawing the route on NO_ROUTE and forgets the removed route ID", async () => {
    const { result } = await withRoute();
    act(() =>
      result.current.applyLiveUpdate({
        type: "NO_ROUTE",
        sentAt: "x",
        reason: "UNREACHABLE",
        causeEdgeId: 503,
        causeLabel: "Corridor B",
      }),
    );
    expect(result.current.drawnRoute).toBeNull();
    expect(result.current.state).toMatchObject({
      liveUpdate: { kind: "NO_ROUTE", previous: FOUND_ROUTE },
    });
    await act(async () => {
      await result.current.request(
        { buildingId: 1, sourceNodeId: 102, destinationNodeId: 203 },
        { inputKey: "k" },
      );
    });
    expect(JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body)).previousRouteId).toBeNull();
  });
});

describe("reroute states in the route panel (PRD §10.3)", () => {
  const props = {
    floors: BUILDING_MAP.floors,
    edges: BUILDING_MAP.edges,
    algorithmLabel: "A*",
    outOfDate: false,
    selectedStep: null,
    onSelectStep: vi.fn(),
    onShowWithStairs: vi.fn(),
    onRetry: vi.fn(),
  };

  it("shows the rerouted strip naming the closed corridor", () => {
    render(
      <RoutePanel
        {...props}
        state={{
          status: "success",
          meta: { inputKey: "k" },
          response: FOUND_ROUTE,
          liveUpdate: {
            kind: "REROUTED",
            causeEdgeId: 504,
            causeLabel: "Corridor C",
            previous: FOUND_ROUTE,
          },
        }}
      />,
    );
    expect(screen.getByText(reroutedMessage("Corridor C"))).toBeInTheDocument();
    expect(reroutedMessage("Corridor C")).toBe("Route updated — Corridor C is closed.");
  });

  it("shows the blocked banner with Get route when no alternative exists", () => {
    render(
      <RoutePanel
        {...props}
        state={{
          status: "success",
          meta: { inputKey: "k" },
          response: FOUND_ROUTE,
          liveUpdate: {
            kind: "NO_ROUTE",
            reason: "UNREACHABLE",
            causeEdgeId: 504,
            causeLabel: "Corridor C",
            previous: FOUND_ROUTE,
          },
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(ROUTE_MESSAGES.reroutedBlocked);
    expect(screen.getByRole("alert")).toHaveTextContent("Closed: Corridor C.");
    expect(screen.getByRole("button", { name: "Get route" })).toBeInTheDocument();
  });

  it("warns when live updates are paused", () => {
    render(
      <RoutePanel
        {...props}
        livePaused
        state={{ status: "success", meta: { inputKey: "k" }, response: FOUND_ROUTE }}
      />,
    );
    expect(screen.getByText(ROUTE_MESSAGES.livePaused)).toBeInTheDocument();
  });
});

describe("LiveIndicator (T17.2)", () => {
  afterEach(() => vi.restoreAllMocks());

  function withStatus(status: connection.RealtimeStatus) {
    vi.spyOn(connection, "realtime").mockReturnValue({
      subscribe: () => () => undefined,
      getStatus: () => status,
      onStatusChange: () => () => undefined,
      onReconnect: () => () => undefined,
    });
  }

  it.each([
    ["connected", null],
    ["idle", null],
    ["reconnecting", "Live updates paused — reconnecting…"],
    ["offline", "Offline"],
  ] as const)("%s → %s", (status, text) => {
    withStatus(status);
    const { container } = render(<LiveIndicator />);
    if (text === null) expect(container).toBeEmptyDOMElement();
    else expect(screen.getByRole("status")).toHaveTextContent(text);
  });
});
