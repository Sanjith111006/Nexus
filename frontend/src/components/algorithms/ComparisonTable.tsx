import { cn } from "@/lib/cn";
import { formatDistance, formatExecutionTime } from "@/lib/format";
import {
  ALGORITHM_LABEL,
  AlgorithmKey,
  isLower,
  TagChip,
  type AlgorithmId,
  type AlgorithmMetrics,
  type ComparisonTag,
} from "./algorithmMeta";

export interface ComparisonEntry {
  readonly algorithm: AlgorithmId;
  readonly metrics: AlgorithmMetrics;
  /** `false` when this algorithm returned `NO_ROUTE`; distance and path edges show "—". */
  readonly found: boolean;
}

export interface ComparisonTableProps {
  /** N3 results: A* then Dijkstra. */
  readonly entries: readonly [ComparisonEntry, ComparisonEntry];
  /** N3 `sameDistance`. */
  readonly sameDistance: boolean;
  readonly runs?: number;
  readonly className?: string;
}

interface Row {
  readonly label: string;
  readonly value: (entry: ComparisonEntry) => string;
  readonly compare?: {
    readonly pick: (m: AlgorithmMetrics) => number;
    readonly tag: ComparisonTag;
  };
}

const EMPTY = "—";

/**
 * Side-by-side metrics for both algorithms (IMPLEMENTATION_PLAN T18.2). Shown on every
 * breakpoint so small screens, which show one graph at a time, still compare both (§10.3).
 */
export function ComparisonTable({
  entries,
  sameDistance,
  runs = 5,
  className,
}: ComparisonTableProps) {
  const rows: readonly Row[] = [
    {
      label: "Distance",
      value: (e) => (e.found ? formatDistance(e.metrics.distanceMeters) : EMPTY),
    },
    {
      label: "Explored nodes",
      value: (e) => String(e.metrics.exploredNodeCount),
      compare: { pick: (m) => m.exploredNodeCount, tag: "fewer" },
    },
    {
      label: "Path edges",
      value: (e) => (e.found ? String(e.metrics.pathEdgeCount) : EMPTY),
    },
    {
      label: `Avg. execution time (${runs} runs)`,
      value: (e) => formatExecutionTime(e.metrics.averageExecutionTimeMicros),
      compare: { pick: (m) => m.averageExecutionTimeMicros, tag: "faster" },
    },
  ];
  const bothFound = entries[0].found && entries[1].found;

  return (
    <div className={cn("rounded-md border border-line-subtle bg-surface-card", className)}>
      <table className="w-full border-collapse text-small">
        <caption className="px-4 pt-4 text-left text-h3 text-fg-primary">Comparison</caption>
        <thead>
          <tr className="border-b border-line-subtle">
            <th scope="col" className="px-4 py-3 text-left text-caption text-fg-secondary">
              Metric
            </th>
            {entries.map((entry) => (
              <th
                key={entry.algorithm}
                scope="col"
                className="px-4 py-3 text-left text-caption text-fg-secondary"
              >
                <span className="flex items-center gap-2">
                  <span className="text-small text-fg-primary">
                    {ALGORITHM_LABEL[entry.algorithm]}
                  </span>
                  <AlgorithmKey algorithm={entry.algorithm} showText={false} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-line-subtle last:border-b-0">
              <th scope="row" className="px-4 py-3 text-left font-normal text-fg-secondary">
                {row.label}
              </th>
              {entries.map((entry, index) => {
                const other = entries[index === 0 ? 1 : 0];
                const tag =
                  row.compare &&
                  isLower(row.compare.pick(entry.metrics), row.compare.pick(other.metrics))
                    ? row.compare.tag
                    : null;
                return (
                  <td
                    key={entry.algorithm}
                    className="px-4 py-3 font-mono text-data text-fg-primary figures-tabular"
                  >
                    <span className="flex items-baseline gap-2">
                      {row.value(entry)}
                      {tag ? <TagChip tag={tag} /> : null}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {bothFound ? (
        <p className="border-t border-line-subtle px-4 py-3 text-caption text-fg-secondary">
          {sameDistance
            ? "Both algorithms found a path of the same length."
            : "The two paths differ in length."}
        </p>
      ) : null}
    </div>
  );
}
