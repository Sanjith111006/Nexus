import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { InstructionList, stepNodeIds } from "@/components/navigation/InstructionList";
import {
  LOCKED_AVOID_STAIRS_HINT,
  PreferenceToggles,
} from "@/components/navigation/PreferenceToggles";
import { ROUTE_MESSAGES, RoutePanel } from "@/components/navigation/RoutePanel";
import type { RouteState } from "@/hooks/useRoute";
import type { Preferences } from "@/lib/api/types";
import { DEFAULT_PREFERENCES } from "@/state/preferences";
import { BUILDING_MAP, FOUND_ROUTE, noRoute } from "../../support/buildingMap";
import { ApiError } from "@/lib/api/errors";

function panel(state: RouteState, overrides: Partial<Parameters<typeof RoutePanel>[0]> = {}) {
  const props = {
    state,
    floors: BUILDING_MAP.floors,
    edges: BUILDING_MAP.edges,
    algorithmLabel: "A*",
    outOfDate: false,
    selectedStep: null,
    onSelectStep: vi.fn(),
    onShowWithStairs: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  };
  render(<RoutePanel {...props} />);
  return props;
}

const success = (response = FOUND_ROUTE, relaxed = false): RouteState => ({
  status: "success",
  meta: { inputKey: "k", relaxed },
  response,
});

describe("RoutePanel states (PRD §10.3)", () => {
  it("asks for a start and destination before any route", () => {
    panel({ status: "idle" });
    expect(screen.getByText(ROUTE_MESSAGES.noRouteYet)).toBeInTheDocument();
  });

  it("shows a skeleton while the first route is calculated", () => {
    panel({ status: "loading", meta: { inputKey: "k" }, previous: null });
    expect(screen.getByRole("status", { name: "Calculating route" })).toBeInTheDocument();
  });

  it("shows summary and steps for a found route", () => {
    panel(success());
    const summary = screen.getByRole("region", { name: "Route summary" });
    expect(summary).toHaveTextContent("43");
    expect(summary).toHaveTextContent("56");
    expect(summary).toHaveTextContent("Ground to Floor 1. 1 floor change.");
    expect(screen.getByRole("list", { name: "Directions" }).children).toHaveLength(3);
  });

  it("marks an out-of-date route (DD4)", () => {
    panel(success(), { outOfDate: true });
    expect(screen.getByText(ROUTE_MESSAGES.outOfDate)).toBeInTheDocument();
  });

  it("explains an unreachable destination and names the closures", () => {
    panel(success(noRoute("UNREACHABLE")));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(ROUTE_MESSAGES.unreachable);
    expect(alert).toHaveTextContent("Closed: Corridor C.");
  });

  it("offers the stairs route only on request when no accessible route exists", async () => {
    const props = panel(success(noRoute("NO_ACCESSIBLE_ROUTE")));
    expect(screen.getByRole("alert")).toHaveTextContent(ROUTE_MESSAGES.noAccessible);
    expect(screen.queryByRole("list", { name: "Directions" })).toBeNull();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: ROUTE_MESSAGES.showWithStairs }));
    expect(props.onShowWithStairs).toHaveBeenCalled();
  });

  it("warns that a relaxed route uses stairs", () => {
    panel(success(FOUND_ROUTE, true));
    expect(screen.getByText(ROUTE_MESSAGES.usesStairs)).toBeInTheDocument();
  });

  it("says when you are already there", () => {
    panel(success({ ...FOUND_ROUTE, alreadyAtDestination: true, nodeIds: [102], edgeIds: [] }));
    expect(screen.getByText(ROUTE_MESSAGES.alreadyThere)).toBeInTheDocument();
  });

  it("shows failures with Retry and plain messages", async () => {
    const props = panel({
      status: "error",
      meta: { inputKey: "k" },
      error: new ApiError({ status: 429, code: "RATE_LIMITED", message: "x" }),
      previous: null,
    });
    expect(screen.getByRole("alert")).toHaveTextContent(ROUTE_MESSAGES.rateLimited);
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(props.onRetry).toHaveBeenCalled();
  });
});

describe("InstructionList", () => {
  it("is an ordered list whose steps can be selected", async () => {
    const onSelect = vi.fn();
    render(
      <InstructionList
        instructions={FOUND_ROUTE.instructions}
        floors={BUILDING_MAP.floors}
        selectedIndex={1}
        onSelect={onSelect}
      />,
    );
    const steps = screen.getAllByRole("button");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[1]).toHaveTextContent("Take the elevator to Floor 1");
    await userEvent.setup().click(steps[2] as HTMLElement);
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("finds the nodes a step covers", () => {
    expect(stepNodeIds(FOUND_ROUTE.nodeIds, FOUND_ROUTE.instructions, 0)).toEqual([102, 103, 104]);
    expect(stepNodeIds(FOUND_ROUTE.nodeIds, FOUND_ROUTE.instructions, 2)).toEqual([202, 203]);
    expect(stepNodeIds(FOUND_ROUTE.nodeIds, FOUND_ROUTE.instructions, 9)).toEqual([]);
  });
});

describe("PreferenceToggles", () => {
  function Harness() {
    const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
    return <PreferenceToggles preferences={preferences} onChange={setPreferences} />;
  }

  it("locks Avoid stairs on while wheelchair accessible is on (FR-ACC-05)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const avoidStairs = screen.getByRole("switch", { name: "Avoid stairs" });
    expect(avoidStairs).not.toBeChecked();
    await user.click(screen.getByRole("switch", { name: "Wheelchair accessible" }));
    expect(avoidStairs).toBeChecked();
    expect(avoidStairs).toBeDisabled();
    expect(avoidStairs).toHaveAccessibleDescription(LOCKED_AVOID_STAIRS_HINT);
    await user.click(screen.getByRole("switch", { name: "Wheelchair accessible" }));
    expect(avoidStairs).not.toBeChecked();
  });
});
