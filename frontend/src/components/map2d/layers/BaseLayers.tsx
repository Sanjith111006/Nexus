import type { MapFloor } from "@/lib/map/types";
import { project, type ViewTransform } from "@/lib/map/viewTransform";

/** Minor 1 m grid lines are hidden below this zoom (DESIGN.md §3.4). */
export const MINOR_GRID_MIN_PIXELS_PER_METER = 12;
const MAJOR_GRID_METERS = 5;

/** Plan grid behind the floor slab, aligned to plan metres at every zoom. */
export function GridLayer({
  id,
  transform,
}: {
  readonly id: string;
  readonly transform: ViewTransform;
}) {
  const showMinor = transform.scale >= MINOR_GRID_MIN_PIXELS_PER_METER;
  const patternTransform = `translate(${transform.translateX} ${transform.translateY}) scale(${transform.scale})`;
  const hairline = 1 / transform.scale;
  return (
    <g aria-hidden="true" data-layer="grid">
      <defs>
        <pattern
          id={`${id}-grid-minor`}
          width={1}
          height={1}
          patternUnits="userSpaceOnUse"
          patternTransform={patternTransform}
        >
          <path
            d="M 1 0 L 0 0 0 1"
            fill="none"
            stroke="var(--color-map-grid)"
            strokeWidth={hairline}
          />
        </pattern>
        <pattern
          id={`${id}-grid-major`}
          width={MAJOR_GRID_METERS}
          height={MAJOR_GRID_METERS}
          patternUnits="userSpaceOnUse"
          patternTransform={patternTransform}
        >
          <path
            d={`M ${MAJOR_GRID_METERS} 0 L 0 0 0 ${MAJOR_GRID_METERS}`}
            fill="none"
            stroke="var(--color-map-grid)"
            strokeWidth={hairline * 1.5}
          />
        </pattern>
      </defs>
      {showMinor ? <rect width="100%" height="100%" fill={`url(#${id}-grid-minor)`} /> : null}
      <rect width="100%" height="100%" fill={`url(#${id}-grid-major)`} />
    </g>
  );
}

/** The walkable floor area with its outer wall. */
export function FloorSlabLayer({
  floor,
  transform,
}: {
  readonly floor: MapFloor;
  readonly transform: ViewTransform;
}) {
  const origin = project(transform, { x: 0, y: 0 });
  return (
    <rect
      aria-hidden="true"
      data-layer="floor-slab"
      x={origin.x}
      y={origin.y}
      width={floor.widthMeters * transform.scale}
      height={floor.depthMeters * transform.scale}
      fill="var(--color-map-floor)"
      stroke="var(--color-map-wall)"
      strokeWidth={2}
    />
  );
}
