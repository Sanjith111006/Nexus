import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, vi } from "vitest";
import { TopBar } from "@/components/layout/TopBar";
import { TEST_ADMIN, TEST_USER, guest, renderWithProviders, signedIn } from "../../support/render";
import { resetNavigation, setLocation } from "../../support/navigation";

vi.mock("next/navigation", () =>
  import("../../support/navigation").then((m) => m.navigationModule),
);

describe("TopBar", () => {
  beforeEach(() => {
    resetNavigation();
  });

  it("shows public links and Log in for guests, marking the current page", () => {
    setLocation("/explore");
    renderWithProviders(<TopBar />, { user: guest });
    const nav = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(nav).toBeDefined();
    expect(screen.getByRole("link", { name: "Explore" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Navigate" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fexplore",
    );
  });

  it("hides Admin for regular users", () => {
    renderWithProviders(<TopBar />, { user: signedIn(TEST_USER) });
    expect(screen.queryByRole("link", { name: "Admin" })).toBeNull();
    expect(screen.getByRole("button", { name: /Test User/ })).toBeInTheDocument();
  });

  it("shows Admin for admins", () => {
    renderWithProviders(<TopBar />, { user: signedIn(TEST_ADMIN) });
    expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });

  it("opens the mobile menu", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TopBar />, { user: guest });
    const toggle = screen.getByRole("button", { name: "Open menu" });
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getAllByRole("link", { name: "Navigate" })).toHaveLength(2);
  });
});
