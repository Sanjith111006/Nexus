import { cn } from "@/lib/cn";
import { formatDistance, formatExecutionTime } from "@/lib/format";

export interface AlgorithmMetrics {
  readonly distanceMeters: number;
  readonly exploredNodeCount: number;
  readonly pathEdgeCount: number;
  readonly averageExecutionTimeMicros: number;
}

export interface AlgorithmResultPanelProps {
  readonly algorithm: "ASTAR" | "DIJKSTRA";
  readonly metrics: AlgorithmMetrics | null;
  readonly comparisonMetrics?: AlgorithmMetrics | null;
  readonly isLoading?: boolean;
  readonly className?: string;
}

const ALGORITHM_LABEL = {
  ASTAR: "A*",
  DIJKSTRA: "Dijkstra",
} as const;

function isBetter(value: number, comparison: number | undefined): boolean {
  return comparison !== undefined && value < comparison;
}

/** Result card for the Algorithms page, including non-colour path-style identification. */
export function AlgorithmResultPanel({
  algorithm,
  metrics,
  comparisonMetrics = null,
  isLoading = false,
  className,
}: AlgorithmResultPanelProps) {
  const isAStar = algorithm === "ASTAR";
  const colourClass = isAStar ? "bg-accent" : "bg-accent-secondary";
  const lineClass = isAStar ? "border-solid" : "border-dashed";

  return (
    <section aria-label={`${ALGORITHM_LABEL[algorithm]} results`} className={cn("rounded-md border border-line-subtle bg-surface-card p-4", className)}>
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-h3 text-fg-primary">{ALGORITHM_LABEL[algorithm]}</h2>
        <span className="flex items-center gap-2 text-caption text-fg-secondary">
          <span aria-hidden className={cn("h-3 w-3 rounded-sm", colourClass)} />
          <span aria-hidden className={cn("w-6 border-t-2", lineClass, isAStar ? "border-accent" : "border-accent-secondary")} />
          {isAStar ? "Solid path" : "Dashed path"}
        </span>
      </header>
      {isLoading ? (
        <p className="mt-4 text-small text-fg-secondary" aria-live="polite">Calculating route…</p>
      ) : metrics === null ? (
        <p className="mt-4 text-small text-fg-secondary">Pick a start and end, then run the comparison.</p>
      ) : (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          <Metric label="Distance" value={formatDistance(metrics.distanceMeters)} />
          <Metric
            label="Explored nodes"
            value={String(metrics.exploredNodeCount)}
            tag={isBetter(metrics.exploredNodeCount, comparisonMetrics?.exploredNodeCount) ? "fewer" : undefined}
          />
          <Metric label="Path edges" value={String(metrics.pathEdgeCount)} />
          <Metric
            label="Avg. execution time"
            value={formatExecutionTime(metrics.averageExecutionTimeMicros)}
            tag={isBetter(metrics.averageExecutionTimeMicros, comparisonMetrics?.averageExecutionTimeMicros) ? "faster" : undefined}
            hint="over 5 runs"
          />
        </dl>
      )}
    </section>
  );
}

function Metric({ label, value, tag, hint }: { readonly label: string; readonly value: string; readonly tag?: "fewer" | "faster"; readonly hint?: string }) {
  return (
    <div>
      <dt className="text-caption text-fg-secondary">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-2 text-data font-mono text-fg-primary">
        {value}
        {tag ? <span className="rounded-full bg-surface-hover px-2 py-1 text-caption font-sans text-fg-secondary">{tag}</span> : null}
      </dd>
      {hint ? <p className="mt-1 text-caption text-fg-muted">{hint}</p> : null}
    </div>
  );
}
