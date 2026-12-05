import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { NavigateView } from "@/app/navigate/NavigateView";
import { ROUTE_MESSAGES } from "@/components/navigation/RoutePanel";
import { NavigateSessionProvider } from "@/state/NavigateSessionContext";
import { BUILDING_MAP, FOUND_ROUTE, noRoute } from "../../support/buildingMap";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";
import { resetNavigation, router, setLocation } from "../../support/navigation";
import { guest, renderWithProviders } from "../../support/render";

vi.mock("next/navigation", () =>
  import("../../support/navigation").then((m) => m.navigationModule),
);

function respond(fetchMock: ReturnType<typeof mockFetch>, route = FOUND_ROUTE) {
  fetchMock.mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/api/buildings") return jsonResponse({ body: { items: [BUILDING_MAP.building] } });
    if (url === "/api/buildings/1/map") return jsonResponse({ body: BUILDING_MAP });
    if (url === "/api/navigation/route") return jsonResponse({ body: route });
    return problem(404, "NOT_FOUND");
  });
}

function renderNavigate() {
  return renderWithProviders(
    <NavigateSessionProvider>
      <NavigateView />
    </NavigateSessionProvider>,
    { user: guest },
  );
}

function routeCalls(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.filter(([url]) => String(url) === "/api/navigation/route");
}

describe("Navigate page", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    resetNavigation();
    window.sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads the only building's map and waits for a start and destination", async () => {
    respond(fetchMock);
    setLocation("/navigate");
    renderNavigate();
    expect(
      await screen.findByRole("region", { name: /Map of NEXUS Demo Block/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get route" })).toBeDisabled();
    expect(screen.getByText("Choose a start and destination to get a route.")).toBeInTheDocument();
    expect(screen.getByText(ROUTE_MESSAGES.noRouteYet)).toBeInTheDocument();
  });

  it("restores From/To from a deep link and requests a route from the server", async () => {
    respond(fetchMock);
    setLocation("/navigate", "building=1&from=l11&to=l31&preferElevator=1");
    renderNavigate();
    const button = await screen.findByRole("button", { name: "Get route" });
    expect(screen.getByRole("combobox", { name: "From" })).toHaveValue("Main Hall (G01)");
    expect(screen.getByRole("combobox", { name: "To" })).toHaveValue("Networks Lab (201)");
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.setup().click(button);

    expect(await screen.findByRole("list", { name: "Directions" })).toBeInTheDocument();
    const [call] = routeCalls(fetchMock);
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      buildingId: 1,
      sourceNodeId: 102,
      destinationNodeId: 203,
      destinationLocationId: 31,
      algorithm: "ASTAR",
      preferences: { wheelchairAccessible: false, avoidStairs: false, preferElevator: true },
      previousRouteId: null,
    });
    expect(
      screen.getByText(/Route found: 43 metres, 56 seconds, 1 floor change/),
    ).toBeInTheDocument();
  });

  it("shows the stairs route only when asked, after no accessible route", async () => {
    respond(fetchMock, noRoute("NO_ACCESSIBLE_ROUTE"));
    setLocation("/navigate", "building=1&from=l11&to=l31&wheelchair=1");
    renderNavigate();
    const button = await screen.findByRole("button", { name: "Get route" });
    await waitFor(() => expect(button).toBeEnabled());
    const user = userEvent.setup();
    await user.click(button);
    const show = await screen.findByRole("button", { name: ROUTE_MESSAGES.showWithStairs });
    expect(screen.queryByRole("list", { name: "Directions" })).toBeNull();

    respond(fetchMock, FOUND_ROUTE);
    await user.click(show);
    expect(await screen.findByText(ROUTE_MESSAGES.usesStairs)).toBeInTheDocument();
    const relaxed = routeCalls(fetchMock).at(-1);
    expect(JSON.parse(String(relaxed?.[1]?.body)).preferences).toEqual({
      wheelchairAccessible: false,
      avoidStairs: false,
      preferElevator: false,
    });
  });

  it("marks the missing endpoint inline once the other is chosen (PRD §10.3)", async () => {
    respond(fetchMock);
    setLocation("/navigate", "building=1&from=l11");
    renderNavigate();
    const to = await screen.findByRole("combobox", { name: "To" });
    await waitFor(() => expect(to).toHaveAccessibleDescription("Choose a destination."));
    expect(screen.getByRole("button", { name: "Get route" })).toBeDisabled();
  });

  it("writes chosen preferences to the URL", async () => {
    respond(fetchMock);
    setLocation("/navigate", "building=1");
    renderNavigate();
    await userEvent
      .setup()
      .click(await screen.findByRole("switch", { name: "Wheelchair accessible" }));
    expect(router.replace).toHaveBeenLastCalledWith("/navigate?building=1&wheelchair=1", {
      scroll: false,
    });
  });

  it("explains an unknown building", async () => {
    respond(fetchMock);
    setLocation("/navigate", "building=9");
    renderNavigate();
    expect(await screen.findByText("We couldn't find that building.")).toBeInTheDocument();
  });

  it("shows a map error with Retry", async () => {
    fetchMock.mockImplementation(async (input) =>
      String(input) === "/api/buildings/1/map"
        ? problem(500, "INTERNAL_ERROR")
        : jsonResponse({ body: { items: [BUILDING_MAP.building] } }),
    );
    setLocation("/navigate", "building=1");
    renderNavigate();
    expect(await screen.findByText("Couldn't load the building map.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
