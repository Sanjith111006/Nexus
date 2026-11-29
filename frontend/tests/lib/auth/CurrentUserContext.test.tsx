import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { apiRequest } from "@/lib/api/client";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";
import { TEST_ADMIN, renderWithProviders } from "../../support/render";
import { resetNavigation, router, setLocation } from "../../support/navigation";

vi.mock("next/navigation", () =>
  import("../../support/navigation").then((m) => m.navigationModule),
);

function Probe() {
  const { state, isAdmin } = useCurrentUser();
  return (
    <p>
      {state.status}
      {state.status === "authenticated" ? `:${state.user.name}` : ""}
      {isAdmin ? ":admin" : ""}
    </p>
  );
}

describe("CurrentUserProvider", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    resetNavigation();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the user from /api/auth/me", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: TEST_ADMIN }));
    renderWithProviders(<Probe />);
    expect(screen.getByText("loading")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("authenticated:Test Admin:admin")).toBeInTheDocument(),
    );
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/auth/me");
  });

  it("treats a 401 from /auth/me as guest without redirecting", async () => {
    fetchMock.mockResolvedValueOnce(problem(401, "UNAUTHENTICATED"));
    renderWithProviders(<Probe />);
    await waitFor(() => expect(screen.getByText("guest")).toBeInTheDocument());
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends the user to login with a message when a protected call returns 401", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: TEST_ADMIN }));
    setLocation("/admin");
    window.history.replaceState(null, "", "/admin?tab=floors");
    renderWithProviders(<Probe />);
    await waitFor(() => expect(screen.getByText(/authenticated/)).toBeInTheDocument());

    fetchMock.mockResolvedValueOnce(problem(401, "UNAUTHENTICATED"));
    await act(async () => {
      await apiRequest("/admin/floors").catch(() => undefined);
    });
    expect(screen.getByText("guest")).toBeInTheDocument();
    expect(router.replace).toHaveBeenCalledWith(
      "/login?next=%2Fadmin%3Ftab%3Dfloors&reason=expired",
    );
    window.history.replaceState(null, "", "/");
  });
});
