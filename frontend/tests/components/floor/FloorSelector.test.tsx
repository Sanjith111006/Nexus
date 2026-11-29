import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FloorBadge } from "@/components/floor/FloorBadge";
import {
  FloorSelector,
  floorOptionName,
  type FloorSelectorFloor,
} from "@/components/floor/FloorSelector";

const FLOORS: readonly FloorSelectorFloor[] = [
  { id: 10, level: 0, shortLabel: "G", name: "Ground" },
  { id: 11, level: 1, shortLabel: "1", name: "Labs", onRoute: true },
  { id: 12, level: 2, shortLabel: "2", name: "Offices", hasBlockage: true },
];

function Harness({ initial = 10 }: { readonly initial?: number }) {
  const [selected, setSelected] = useState(initial);
  return <FloorSelector floors={FLOORS} selectedFloorId={selected} onSelect={setSelected} />;
}

describe("FloorSelector", () => {
  it("orders floors like a lift panel, highest first, with descriptive names", () => {
    render(<Harness />);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-label"))).toEqual([
      "Floor 2, Offices, has a closure",
      "Floor 1, Labs, on your route",
      "Floor G, Ground",
    ]);
    expect(screen.getByRole("radiogroup", { name: "Floor" })).toBeInTheDocument();
  });

  it("marks the current floor as checked", () => {
    render(<Harness initial={11} />);
    expect(screen.getByRole("radio", { name: /Floor 1/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Floor G/ })).not.toBeChecked();
  });

  it("moves between floors with arrow keys", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: /Floor G/ }));
    // Radix moves focus on the next tick and selects only while the arrow key is held, as in
    // a real key press; user-event's plain "{ArrowUp}" releases the key immediately.
    await user.keyboard("{ArrowUp>}");
    await waitFor(() => expect(screen.getByRole("radio", { name: /Floor 1/ })).toBeChecked());
    await user.keyboard("{/ArrowUp}{ArrowUp>}");
    await waitFor(() => expect(screen.getByRole("radio", { name: /Floor 2/ })).toBeChecked());
    await user.keyboard("{/ArrowUp}");
  });

  it("selects on click", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: /Floor 2/ }));
    expect(screen.getByRole("radio", { name: /Floor 2/ })).toBeChecked();
  });

  it("does not repeat the label when name equals short label", () => {
    expect(floorOptionName({ id: 1, level: 0, shortLabel: "G", name: "G" })).toBe("Floor G");
  });
});

describe("FloorBadge", () => {
  it("renders each state with a non-colour marker", () => {
    const { container, rerender } = render(<FloorBadge label="1" />);
    expect(container.textContent).toBe("1");
    expect(screen.queryByTestId("floor-badge-route-dot")).toBeNull();

    rerender(<FloorBadge label="1" current onRoute hasBlockage />);
    expect(container.querySelector("[data-current]")).not.toBeNull();
    expect(screen.getByTestId("floor-badge-route-dot")).toBeInTheDocument();
    expect(screen.getByTestId("floor-badge-blockage")).toBeInTheDocument();
  });
});
