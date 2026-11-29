import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExplorationPlayer } from "@/components/algorithms/ExplorationPlayer";

describe("ExplorationPlayer", () => {
  it("steps through explored nodes and restarts", async () => {
    const user = userEvent.setup();
    const progress: number[][] = [];
    render(<ExplorationPlayer exploredNodeIds={[1, 2]} onProgressChange={(nodes) => progress.push([...nodes])} />);

    await user.click(screen.getByRole("button", { name: "Show next explored node" }));
    expect(screen.getByText("1 of 2 explored")).toBeInTheDocument();
    expect(progress.at(-1)).toEqual([1]);

    await user.click(screen.getByRole("button", { name: "Restart exploration" }));
    expect(screen.getByText("0 of 2 explored")).toBeInTheDocument();
  });

  it("uses step-through only when reduced motion is requested", () => {
    render(<ExplorationPlayer exploredNodeIds={[1]} reducedMotion onProgressChange={() => undefined} />);
    expect(screen.queryByRole("button", { name: "Play exploration" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show next explored node" })).toBeInTheDocument();
  });
});
