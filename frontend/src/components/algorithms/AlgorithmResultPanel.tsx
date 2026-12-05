import { cn } from "@/lib/cn";
import { formatDistance, formatExecutionTime } from "@/lib/format";
import {
  ALGORITHM_LABEL,
  AlgorithmKey,
  isLower,
  NO_ROUTE_TEXT,
  TagChip,
  type AlgorithmId,
  type AlgorithmMetrics,
  type ComparisonTag,
  type NoRouteReason,
} from "./algorithmMeta";

export type { AlgorithmMetrics } from "./algorithmMeta";

export interface AlgorithmResultPanelProps {
  readonly algorithm: AlgorithmId;
  /** `null` before the first run. */
  readonly metrics: AlgorithmMetrics | null;
  /** The other algorithm's metrics, for the "fewer" / "faster" tags. */
  readonly comparisonMetrics?: AlgorithmMetrics | null;
  /** Set when this algorithm returned `NO_ROUTE` (explored count is still shown). */
  readonly noRouteReason?: NoRouteReason | null;
  /** Runs averaged for the execution time (N3 `runs`). */
  readonly runs?: number;
  readonly isLoading?: boolean;
  readonly className?: string;
}

/** Result card for the Algorithms page (DESIGN.md §6.23). */
export function AlgorithmResultPanel({
  algorithm,
  metrics,
  comparisonMetrics = null,
  noRouteReason = null,
  runs = 5,
  isLoading = false,
  className,
}: AlgorithmResultPanelProps) {
  const tag = (value: number, other: number | undefined, name: ComparisonTag) =>
    isLower(value, other) ? name : undefined;

  return (
    <section
      aria-label={`${ALGORITHM_LABEL[algorithm]} results`}
      aria-busy={isLoading || undefined}
      className={cn("rounded-md border border-line-subtle bg-surface-card p-4", className)}
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-h3 text-fg-primary">{ALGORITHM_LABEL[algorithm]}</h2>
        <AlgorithmKey algorithm={algorithm} />
      </header>
      {isLoading ? (
        <p className="mt-4 text-small text-fg-secondary" aria-live="polite">
          Calculating route…
        </p>
      ) : metrics === null ? (
        <p className="mt-4 text-small text-fg-secondary">
          Pick a start and end, then run the comparison.
        </p>
      ) : noRouteReason !== null ? (
        <div className="mt-4">
          <p className="text-small text-fg-primary">{NO_ROUTE_TEXT[noRouteReason]}</p>
          <dl className="mt-3">
            <Metric label="Explored nodes" value={String(metrics.exploredNodeCount)} />
          </dl>
        </div>
      ) : (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          <Metric label="Distance" value={formatDistance(metrics.distanceMeters)} />
          <Metric
            label="Explored nodes"
            value={String(metrics.exploredNodeCount)}
            tag={tag(metrics.exploredNodeCount, comparisonMetrics?.exploredNodeCount, "fewer")}
          />
          <Metric label="Path edges" value={String(metrics.pathEdgeCount)} />
          <Metric
            label="Avg. execution time"
            value={formatExecutionTime(metrics.averageExecutionTimeMicros)}
            tag={tag(
              metrics.averageExecutionTimeMicros,
              comparisonMetrics?.averageExecutionTimeMicros,
              "faster",
            )}
            hint={`over ${runs} runs`}
          />
        </dl>
      )}
    </section>
  );
}

function Metric({
  label,
  value,
  tag,
  hint,
}: {
  readonly label: string;
  readonly value: string;
  readonly tag?: ComparisonTag | undefined;
  readonly hint?: string | undefined;
}) {
  return (
    <div>
      <dt className="text-caption text-fg-secondary">{label}</dt>
      {/* A <dl> group may hold only <dt>/<dd>, so the hint lives inside the <dd> (axe definition-list). */}
      <dd className="mt-1">
        <span className="flex items-baseline gap-2 font-mono text-data text-fg-primary figures-tabular">
          {value}
          {tag ? <TagChip tag={tag} /> : null}
        </span>
        {hint ? <span className="mt-1 block text-caption text-fg-secondary">{hint}</span> : null}
      </dd>
    </div>
  );
}
