import { render, screen, within } from "@testing-library/react";
import { ComparisonTable, type ComparisonEntry } from "@/components/algorithms/ComparisonTable";

const ASTAR: ComparisonEntry = {
  algorithm: "ASTAR",
  found: true,
  metrics: {
    distanceMeters: 42,
    exploredNodeCount: 8,
    pathEdgeCount: 4,
    averageExecutionTimeMicros: 900,
  },
};
const DIJKSTRA: ComparisonEntry = {
  algorithm: "DIJKSTRA",
  found: true,
  metrics: {
    distanceMeters: 42,
    exploredNodeCount: 14,
    pathEdgeCount: 4,
    averageExecutionTimeMicros: 700,
  },
};

describe("ComparisonTable", () => {
  it("shows both algorithms per metric with fewer/faster tags", () => {
    render(<ComparisonTable entries={[ASTAR, DIJKSTRA]} sameDistance />);
    const table = screen.getByRole("table", { name: "Comparison" });
    expect(within(table).getByRole("columnheader", { name: "A*" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Dijkstra" })).toBeInTheDocument();

    const explored = within(table).getByRole("row", { name: /Explored nodes/ });
    expect(within(explored).getAllByRole("cell")[0]).toHaveTextContent("8fewer");
    expect(within(explored).getAllByRole("cell")[1]).toHaveTextContent(/^14$/);

    const time = within(table).getByRole("row", { name: /execution time \(5 runs\)/ });
    expect(within(time).getAllByRole("cell")[1]).toHaveTextContent("faster");
    expect(
      screen.getByText("Both algorithms found a path of the same length."),
    ).toBeInTheDocument();
  });

  it("shows a dash for distance when an algorithm found no path", () => {
    render(
      <ComparisonTable
        entries={[
          { ...ASTAR, found: false },
          { ...DIJKSTRA, found: false },
        ]}
        sameDistance={false}
      />,
    );
    const distance = screen.getByRole("row", { name: /Distance/ });
    expect(within(distance).getAllByRole("cell")[0]).toHaveTextContent("—");
    expect(screen.queryByText(/same length|differ in length/)).not.toBeInTheDocument();
  });
});
