import { cn } from "@/lib/cn";

/** N1 algorithm identifiers (API.md §6.3). */
export type AlgorithmId = "ASTAR" | "DIJKSTRA";

export const ALGORITHM_LABEL: Record<AlgorithmId, string> = {
  ASTAR: "A*",
  DIJKSTRA: "Dijkstra",
};

/** The N3 metrics shown for each algorithm. */
export interface AlgorithmMetrics {
  readonly distanceMeters: number;
  readonly exploredNodeCount: number;
  readonly pathEdgeCount: number;
  readonly averageExecutionTimeMicros: number;
}

export type NoRouteReason = "UNREACHABLE" | "NO_ACCESSIBLE_ROUTE";

export const NO_ROUTE_TEXT: Record<NoRouteReason, string> = {
  UNREACHABLE: "No path between these points.",
  NO_ACCESSIBLE_ROUTE: "No path that meets your accessibility settings.",
};

export type ComparisonTag = "fewer" | "faster";

/** True when `value` is strictly lower than the other algorithm's value. */
export function isLower(value: number, other: number | undefined): boolean {
  return other !== undefined && value < other;
}

/**
 * Colour square plus line style, so A* (solid, accent) and Dijkstra (long dash,
 * accent.secondary) are told apart without colour (DESIGN.md §6.23).
 */
export function AlgorithmKey({
  algorithm,
  showText = true,
}: {
  readonly algorithm: AlgorithmId;
  readonly showText?: boolean;
}) {
  const isAStar = algorithm === "ASTAR";
  return (
    <span className="inline-flex items-center gap-2 text-caption text-fg-secondary">
      <span
        aria-hidden="true"
        className={cn("size-3 rounded-sm", isAStar ? "bg-accent" : "bg-accent-secondary")}
      />
      <span
        aria-hidden="true"
        className={cn(
          "w-6 border-t-2",
          isAStar ? "border-solid border-accent" : "border-dashed border-accent-secondary",
        )}
      />
      {showText ? (isAStar ? "Solid path" : "Dashed path") : null}
    </span>
  );
}

export function TagChip({ tag }: { readonly tag: ComparisonTag }) {
  return (
    <span className="rounded-full bg-surface-hover px-2 py-1 font-sans text-caption text-fg-secondary">
      {tag}
    </span>
  );
}
