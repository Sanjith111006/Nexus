import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { AdminView } from "@/app/admin/AdminView";
import {
  ADMIN_BUILDING,
  ADMIN_EDGES,
  ADMIN_FLOORS,
  ADMIN_LOCATIONS,
  ADMIN_NODES,
  list,
} from "../../support/adminFixture";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";
import { resetNavigation, router, setLocation } from "../../support/navigation";
import { renderWithProviders, signedIn, TEST_ADMIN } from "../../support/render";

vi.mock("next/navigation", () =>
  import("../../support/navigation").then((m) => m.navigationModule),
);

describe("Admin page (T15.1)", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    resetNavigation();
    fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("/api/admin/buildings"))
        return jsonResponse({ body: list([ADMIN_BUILDING]) });
      if (url.startsWith("/api/admin/floors")) return jsonResponse({ body: list(ADMIN_FLOORS) });
      if (url.startsWith("/api/admin/nodes")) return jsonResponse({ body: list(ADMIN_NODES) });
      if (url.startsWith("/api/admin/edges")) return jsonResponse({ body: list(ADMIN_EDGES) });
      if (url.startsWith("/api/admin/locations"))
        return jsonResponse({ body: list(ADMIN_LOCATIONS) });
      if (url.startsWith("/api/admin/closures"))
        return jsonResponse({ body: { blockedEdges: [], unavailableElevators: [] } });
      if (url.startsWith("/api/admin/obstacles")) return jsonResponse({ body: list([]) });
      return problem(404, "NOT_FOUND");
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens on Closures by default", async () => {
    setLocation("/admin");
    renderWithProviders(<AdminView />, { user: signedIn(TEST_ADMIN) });
    expect(await screen.findByText("All corridors are open.")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent(
      "NEXUS Demo Block",
    );
  });

  it("shows the tab named in the URL and lists the building's floors", async () => {
    setLocation("/admin", "tab=floors&building=1");
    renderWithProviders(<AdminView />, { user: signedIn(TEST_ADMIN) });
    const table = await screen.findByRole("table", { name: "Floors" });
    expect(table).toHaveTextContent("Ground");
    expect(table).toHaveTextContent("Floor 1");
    const call = fetchMock.mock.calls.find(([url]) => String(url).startsWith("/api/admin/floors"));
    expect(String(call?.[0])).toBe("/api/admin/floors?limit=500&buildingId=1&sort=level");
  });

  it("keeps the tab in the URL when switching (Back works)", async () => {
    setLocation("/admin", "building=1");
    renderWithProviders(<AdminView />, { user: signedIn(TEST_ADMIN) });
    await screen.findByText("All corridors are open.");
    await userEvent
      .setup()
      .selectOptions(screen.getByRole("combobox", { name: "Section" }), "locations");
    expect(router.replace).toHaveBeenLastCalledWith("/admin?tab=locations&building=1", {
      scroll: false,
    });
  });

  it("asks for a building first when there are none", async () => {
    fetchMock.mockImplementation(async (input) =>
      String(input).startsWith("/api/admin/buildings")
        ? jsonResponse({ body: list([]) })
        : problem(404, "NOT_FOUND"),
    );
    setLocation("/admin", "tab=floors");
    renderWithProviders(<AdminView />, { user: signedIn(TEST_ADMIN) });
    expect(await screen.findByText("Add a building first.")).toBeInTheDocument();
  });
});
