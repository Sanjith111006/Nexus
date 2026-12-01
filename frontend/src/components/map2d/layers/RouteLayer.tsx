import type { CSSProperties } from "react";
import {
  CHEVRON_SPACING_PIXELS,
  chevronsAlong,
  polylineLength,
  routeDrawDurationMs,
} from "@/lib/map/geometry";
import type { MapNode, RouteAppearance } from "@/lib/map/types";
import { project, type Point, type ViewTransform } from "@/lib/map/viewTransform";

const STYLE: Record<
  RouteAppearance,
  {
    readonly stroke: string;
    readonly dash?: string;
    readonly glow: boolean;
    readonly chevrons: boolean;
  }
> = {
  // DESIGN.md §9.4: 4 px accent core with the product's only glow.
  primary: { stroke: "var(--color-accent)", glow: true, chevrons: true },
  // §6.23: Dijkstra is accent.secondary with a long dash, distinguishable without colour.
  comparison: {
    stroke: "var(--color-accent-secondary)",
    dash: "12 8",
    glow: false,
    chevrons: true,
  },
  // §3.4 / §9.6: previous route during a reroute.
  inactive: { stroke: "var(--color-map-route-inactive)", glow: false, chevrons: false },
};

const CORE_WIDTH_PIXELS = 4;
const GLOW_WIDTH_PIXELS = 12;
const CHEVRON_PATH = "M -3 -4 L 2 0 L -3 4";

function toPoints(points: readonly Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(" ");
}

interface RouteLayerProps {
  readonly id: string;
  /** Continuous runs of the route on the current floor (plan coordinates). */
  readonly runs: readonly (readonly MapNode[])[];
  readonly transform: ViewTransform;
  readonly appearance: RouteAppearance;
  /** Draw on from source to destination (`motion.route`); false under reduced motion. */
  readonly drawOn: boolean;
}

/** A route on one floor: glow, core line and direction chevrons. */
export function RouteLayer({ id, runs, transform, appearance, drawOn }: RouteLayerProps) {
  const style = STYLE[appearance];
  const planLength = runs.reduce((total, run) => total + polylineLength(run), 0);
  const drawStyle = {
    "--route-draw-duration": `${routeDrawDurationMs(planLength)}ms`,
  } as CSSProperties;
  // Only the solid primary line draws on; a dashed line would lose its dash pattern.
  const drawProps =
    drawOn && style.dash === undefined
      ? {
          pathLength: 1,
          strokeDasharray: "1",
          className: "animate-route-draw motion-reduce:animate-none",
          style: drawStyle,
        }
      : {};

  return (
    <g aria-hidden="true" data-layer="route" data-appearance={appearance}>
      {style.glow ? (
        <defs>
          <filter id={`${id}-glow`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={4} />
          </filter>
        </defs>
      ) : null}
      {runs.map((run, runIndex) => {
        const screen = run.map((node) => project(transform, node));
        const points = toPoints(screen);
        return (
          <g key={runIndex} data-route-run={runIndex}>
            {style.glow ? (
              <polyline
                points={points}
                fill="none"
                stroke={style.stroke}
                strokeOpacity={0.35}
                strokeWidth={GLOW_WIDTH_PIXELS}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#${id}-glow)`}
                {...drawProps}
              />
            ) : null}
            <polyline
              data-route-core
              points={points}
              fill="none"
              stroke={style.stroke}
              strokeWidth={CORE_WIDTH_PIXELS}
              strokeLinecap="round"
              strokeLinejoin="round"
              {...(style.dash ? { strokeDasharray: style.dash } : {})}
              {...drawProps}
            />
            {style.chevrons
              ? chevronsAlong(screen, CHEVRON_SPACING_PIXELS).map((chevron, index) => (
                  <path
                    key={index}
                    data-chevron
                    d={CHEVRON_PATH}
                    transform={`translate(${chevron.x} ${chevron.y}) rotate(${chevron.angleDegrees})`}
                    fill="none"
                    stroke="var(--color-fg-on-accent)"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))
              : null}
          </g>
        );
      })}
    </g>
  );
}
