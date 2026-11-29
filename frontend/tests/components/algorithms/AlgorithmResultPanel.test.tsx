import { render, screen } from "@testing-library/react";
import { AlgorithmResultPanel } from "@/components/algorithms/AlgorithmResultPanel";

const METRICS = {
  distanceMeters: 42,
  exploredNodeCount: 8,
  pathEdgeCount: 4,
  averageExecutionTimeMicros: 800,
};

describe("AlgorithmResultPanel", () => {
  it("shows the before-run and loading states", () => {
    const { rerender } = render(<AlgorithmResultPanel algorithm="ASTAR" metrics={null} />);
    expect(screen.getByText("Pick a start and end, then run the comparison.")).toBeInTheDocument();

    rerender(<AlgorithmResultPanel algorithm="ASTAR" metrics={null} isLoading />);
    expect(screen.getByText("Calculating route…")).toBeInTheDocument();
  });

  it("shows metrics and comparison tags without relying on colour", () => {
    render(
      <AlgorithmResultPanel
        algorithm="ASTAR"
        metrics={METRICS}
        comparisonMetrics={{ ...METRICS, exploredNodeCount: 12, averageExecutionTimeMicros: 1_200 }}
      />,
    );

    expect(screen.getByRole("region", { name: "A* results" })).toBeInTheDocument();
    expect(screen.getByText("42 m")).toBeInTheDocument();
    expect(screen.getByText("fewer")).toBeInTheDocument();
    expect(screen.getByText("faster")).toBeInTheDocument();
    expect(screen.getByText("Solid path")).toBeInTheDocument();
  });
});
