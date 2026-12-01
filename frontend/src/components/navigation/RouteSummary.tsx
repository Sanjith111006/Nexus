import { Fragment, type ReactNode } from "react";
import { Accessibility, ArrowRight } from "lucide-react";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { GlyphIcon } from "@/components/map2d/glyphs";
import type { Floor, RouteResponse } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDistanceParts, formatDuration, formatFloorChanges } from "@/lib/format";

interface RouteSummaryProps {
  readonly route: Pick<
    RouteResponse,
    "distanceMeters" | "estimatedTimeSeconds" | "floorIds" | "floorChanges" | "preferences"
  >;
  readonly floors: readonly Floor[];
  readonly algorithmLabel: string;
  /** Warning strip above the metrics, e.g. rerouted or "uses stairs" (DESIGN.md §6.8). */
  readonly notice?: ReactNode;
  /** Dims the metrics while a newer route is calculated or inputs changed. */
  readonly muted?: boolean;
  readonly className?: string;
}

function Metric({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-overline text-fg-secondary uppercase">{label}</dt>
      <dd className="flex min-h-control items-center">{children}</dd>
    </div>
  );
}

/** Route summary (DESIGN.md §6.8): distance, time and floors visited, then how it was planned. */
export function RouteSummary({
  route,
  floors,
  algorithmLabel,
  notice,
  muted = false,
  className,
}: RouteSummaryProps) {
  const distance = formatDistanceParts(route.distanceMeters);
  const floorsById = new Map(floors.map((floor) => [floor.id, floor]));
  const visited = route.floorIds.flatMap((id) => floorsById.get(id) ?? []);
  const { wheelchairAccessible, avoidStairs, preferElevator } = route.preferences;

  return (
    <section aria-label="Route summary" className={cn("flex flex-col gap-3", className)}>
      {notice}
      <dl
        className={cn(
          "grid grid-cols-3 gap-3 transition-opacity motion-base",
          muted && "opacity-60",
        )}
      >
        <Metric label="Distance">
          <span className="font-mono text-data-lg text-fg-primary figures-tabular">
            {distance.value}
            <span className="ml-1 text-data text-fg-secondary">{distance.unit}</span>
          </span>
        </Metric>
        <Metric label="Time">
          <span className="font-mono text-data text-fg-primary figures-tabular">
            {formatDuration(route.estimatedTimeSeconds)}
          </span>
        </Metric>
        <Metric label="Floors">
          <span className="flex flex-wrap items-center gap-1">
            {visited.map((floor, index) => (
              <Fragment key={`${floor.id}-${index}`}>
                {index > 0 ? (
                  <ArrowRight aria-hidden="true" className="size-icon-sm text-fg-secondary" />
                ) : null}
                <FloorBadge label={floor.shortLabel} size="sm" />
              </Fragment>
            ))}
            <span className="sr-only">
              {visited.map((floor) => floor.name).join(" to ")}.{" "}
              {formatFloorChanges(route.floorChanges)}.
            </span>
          </span>
        </Metric>
      </dl>
      <p className="flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
        <span>{algorithmLabel}</span>
        {wheelchairAccessible ? (
          <span className="inline-flex items-center gap-1">
            <Accessibility aria-hidden="true" className="size-icon-sm" />
            Wheelchair accessible
          </span>
        ) : avoidStairs ? (
          <span className="inline-flex items-center gap-1">
            <GlyphIcon name="stairs" className="size-icon-sm" />
            No stairs
          </span>
        ) : null}
        {preferElevator ? (
          <span className="inline-flex items-center gap-1">
            <GlyphIcon name="elevator" className="size-icon-sm" />
            Prefers elevators
          </span>
        ) : null}
      </p>
    </section>
  );
}
