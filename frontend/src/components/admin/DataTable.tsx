"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { cn } from "@/lib/cn";

export interface DataTableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly cell: (row: T) => ReactNode;
  /** Present when the column can be sorted; returns the comparable value. */
  readonly sortValue?: (row: T) => string | number;
  /** IDs and codes use the data style (DESIGN.md §6.13). */
  readonly mono?: boolean;
}

interface DataTableProps<T> {
  /** Accessible name, e.g. "Floors of Main Block". */
  readonly label: string;
  readonly columns: readonly DataTableColumn<T>[];
  readonly rows: readonly T[] | null;
  readonly getRowId: (row: T) => number;
  /** Edit / Delete / Block buttons at the end of each row. */
  readonly rowActions?: (row: T) => ReactNode;
  readonly isLoading?: boolean;
  readonly selectedRowId?: number | null;
  readonly onRowSelect?: (row: T) => void;
  readonly initialSort?: { readonly key: string; readonly direction: SortDirection };
  readonly empty: {
    readonly icon: LucideIcon;
    readonly title: string;
    readonly description?: string;
    readonly action?: ReactNode;
  };
  readonly dense?: boolean;
}

export type SortDirection = "ascending" | "descending";

/**
 * Admin data table (DESIGN.md §6.13): sticky overline header, header-button sorting with
 * `aria-sort`, row actions at the end; below `bp.md` rows become stacked label–value cards.
 * Sorting is client-side — admin lists load whole (API.md §2.3, max 500).
 */
export function DataTable<T>({
  label,
  columns,
  rows,
  getRowId,
  rowActions,
  isLoading = false,
  selectedRowId = null,
  onRowSelect,
  initialSort,
  empty,
  dense = false,
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null);

  const sorted = useMemo(() => {
    if (!rows) return null;
    const column = sort ? columns.find((candidate) => candidate.key === sort.key) : undefined;
    if (!sort || !column?.sortValue) return rows;
    const pick = column.sortValue;
    const factor = sort.direction === "ascending" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = pick(a);
      const right = pick(b);
      if (typeof left === "number" && typeof right === "number") return (left - right) * factor;
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * factor;
    });
  }, [rows, columns, sort]);

  if (sorted === null) {
    return isLoading ? <SkeletonList label={`Loading ${label.toLowerCase()}`} rows={5} /> : null;
  }
  if (sorted.length === 0) {
    return (
      <EmptyState
        icon={empty.icon}
        headingLevel={3}
        title={empty.title}
        {...(empty.description ? { description: empty.description } : {})}
        action={empty.action}
      />
    );
  }

  function toggleSort(key: string) {
    setSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "ascending" ? "descending" : "ascending" }
        : { key, direction: "ascending" },
    );
  }

  return (
    <div className={cn("relative", isLoading && "opacity-70")} aria-busy={isLoading || undefined}>
      {/* DESIGN.md §8.2: refreshing data shows a thin progress bar, never a skeleton. */}
      {isLoading ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 z-panel h-hairline animate-shimmer bg-accent"
        />
      ) : null}

      {/* bp.md and up: a real table */}
      <div className="hidden overflow-x-auto rounded-md border border-line-subtle md:block">
        <table aria-label={label} className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-map-labels bg-surface-raised">
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key;
                const SortIcon = !active
                  ? ArrowUpDown
                  : sort.direction === "ascending"
                    ? ArrowUp
                    : ArrowDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? sort.direction : column.sortValue ? "none" : undefined}
                    className="border-b border-line-subtle px-3 py-2 text-overline font-semibold text-fg-secondary uppercase"
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="inline-flex items-center gap-1 uppercase hover:text-fg-primary"
                      >
                        {column.header}
                        <SortIcon aria-hidden="true" className="size-icon-sm" />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {rowActions ? (
                <th scope="col" className="border-b border-line-subtle px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const id = getRowId(row);
              const selected = id === selectedRowId;
              return (
                <tr
                  key={id}
                  aria-selected={onRowSelect ? selected : undefined}
                  onClick={onRowSelect ? () => onRowSelect(row) : undefined}
                  className={cn(
                    "border-b border-line-subtle last:border-b-0",
                    dense ? "h-control" : "h-control-lg",
                    onRowSelect && "cursor-pointer hover:bg-surface-hover",
                    selected && "bg-surface-selected",
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        "px-3 py-1 text-small text-fg-primary",
                        column.mono && "font-mono text-data-sm",
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                  {rowActions ? (
                    <td className="px-3 py-1" onClick={(event) => event.stopPropagation()}>
                      <div className="flex justify-end gap-1">{rowActions(row)}</div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Below bp.md: stacked cards with label–value pairs */}
      <ul aria-label={label} className="flex flex-col gap-2 md:hidden">
        {sorted.map((row) => {
          const id = getRowId(row);
          return (
            <li
              key={id}
              className={cn(
                "rounded-md border border-line-subtle bg-surface-card p-3",
                id === selectedRowId && "border-accent",
              )}
            >
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {columns.map((column) => (
                  <div key={column.key} className="contents">
                    <dt className="text-caption text-fg-secondary">{column.header}</dt>
                    <dd
                      className={cn(
                        "min-w-0 text-small text-fg-primary",
                        column.mono && "font-mono text-data-sm",
                      )}
                    >
                      {column.cell(row)}
                    </dd>
                  </div>
                ))}
              </dl>
              {rowActions || onRowSelect ? (
                <div className="mt-2 flex flex-wrap justify-end gap-1">
                  {onRowSelect ? (
                    <button
                      type="button"
                      onClick={() => onRowSelect(row)}
                      className="mr-auto text-small text-accent underline-offset-2 hover:underline"
                    >
                      Show on map
                    </button>
                  ) : null}
                  {rowActions?.(row)}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
