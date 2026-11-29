import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { AdminGate } from "@/app/admin/AdminGate";
import { BuildingList } from "@/app/BuildingList";
import NotFound from "@/app/not-found";
import { jsonResponse, mockFetch, problem } from "../support/fetch";
import { TEST_ADMIN, TEST_USER, guest, renderWithProviders, signedIn } from "../support/render";
import { resetNavigation, router, setLocation } from "../support/navigation";

vi.mock("next/navigation", () => import("../support/navigation").then((m) => m.navigationModule));

const BUILDING = { id: 1, name: "Main Block", description: "Engineering building", address: null };

describe("BuildingList (landing)", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a single building as a wide card with Start navigating", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: { items: [BUILDING] } }));
    renderWithProviders(<BuildingList />, { user: guest });
    expect(await screen.findByRole("heading", { name: "Main Block" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start navigating" })).toHaveAttribute(
      "href",
      "/navigate?building=1",
    );
  });

  it("lists several buildings as links", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ body: { items: [BUILDING, { ...BUILDING, id: 2, name: "Library" }] } }),
    );
    renderWithProviders(<BuildingList />, { user: guest });
    expect(await screen.findByRole("link", { name: /Library/ })).toHaveAttribute(
      "href",
      "/navigate?building=2",
    );
  });

  it("explains an empty list and offers admins to add a building", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: { items: [] } }));
    renderWithProviders(<BuildingList />, { user: signedIn(TEST_ADMIN) });
    expect(await screen.findByText("No buildings are available yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a building" })).toBeInTheDocument();
  });

  it("does not offer Add a building to guests", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: { items: [] } }));
    renderWithProviders(<BuildingList />, { user: guest });
    expect(await screen.findByText("No buildings are available yet.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add a building" })).toBeNull();
  });

  it("shows an error with Retry", async () => {
    fetchMock
      .mockResolvedValueOnce(problem(500, "INTERNAL_ERROR"))
      .mockResolvedValueOnce(jsonResponse({ body: { items: [BUILDING] } }));
    renderWithProviders(<BuildingList />, { user: guest });
    expect(await screen.findByText("We couldn't load the buildings.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "Main Block" })).toBeInTheDocument();
  });
});

describe("AdminGate", () => {
  beforeEach(() => {
    resetNavigation();
    setLocation("/admin");
  });

  it("redirects guests to login", async () => {
    renderWithProviders(<AdminGate>secret</AdminGate>, { user: guest });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login?next=%2Fadmin"));
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("tells regular users they have no access", () => {
    renderWithProviders(<AdminGate>secret</AdminGate>, { user: signedIn(TEST_USER) });
    expect(
      screen.getByRole("heading", { name: "You don't have access to this page." }),
    ).toBeInTheDocument();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("shows content to admins", () => {
    renderWithProviders(<AdminGate>secret</AdminGate>, { user: signedIn(TEST_ADMIN) });
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("shows a skeleton while the user is loading", () => {
    renderWithProviders(<AdminGate>secret</AdminGate>, { user: { status: "loading" } });
    expect(screen.getByRole("status", { name: "Checking access" })).toBeInTheDocument();
  });
});

describe("NotFound", () => {
  it("links home", () => {
    renderWithProviders(<NotFound />, { user: guest });
    expect(screen.getByRole("heading", { name: "This page doesn't exist." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute("href", "/");
  });
});
