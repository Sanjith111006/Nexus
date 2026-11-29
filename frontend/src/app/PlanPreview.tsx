/**
 * Landing hero visual: one floor drawn in the map style with a sample route (DESIGN.md §12.1).
 *
 * Static placeholder allowed by IMPLEMENTATION_PLAN T11.2 until Person 3's `FloorPlanMap`
 * (Phase 10) exists; it is then replaced by a real rendering of the seed building. Purely
 * decorative — the page text carries all the information.
 */

// Plan coordinates in metres (viewBox units); the drawing is not interactive.
const ROOMS = [
  { x: 2, y: 2, w: 14, h: 10, code: "G01" },
  { x: 18, y: 2, w: 10, h: 10, code: "G02" },
  { x: 30, y: 2, w: 16, h: 10, code: "G03" },
  { x: 2, y: 18, w: 10, h: 10, code: "G04" },
  { x: 14, y: 18, w: 14, h: 10, code: "G05" },
  { x: 30, y: 18, w: 7, h: 10, code: "LIFT" },
  { x: 39, y: 18, w: 7, h: 10, code: "WC" },
] as const;

const ROUTE_POINTS = "6,15 40,15 40,9";

export function PlanPreview() {
  return (
    <svg
      viewBox="0 0 48 30"
      role="presentation"
      aria-hidden="true"
      className="h-auto w-full rounded-lg border border-line-subtle bg-surface-base"
    >
      <defs>
        <pattern id="plan-grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="var(--color-map-grid)" strokeWidth="0.05" />
        </pattern>
        <filter id="route-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.4" />
        </filter>
      </defs>
      <rect width="48" height="30" fill="url(#plan-grid)" />
      <rect
        x="1"
        y="1"
        width="46"
        height="28"
        fill="var(--color-map-floor)"
        stroke="var(--color-map-wall)"
        strokeWidth="0.15"
      />
      {ROOMS.map((room) => (
        <g key={room.code}>
          <rect
            x={room.x}
            y={room.y}
            width={room.w}
            height={room.h}
            fill="var(--color-map-room)"
            stroke="var(--color-map-wall)"
            strokeWidth="0.1"
          />
          <text
            x={room.x + room.w / 2}
            y={room.y + room.h / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="var(--color-fg-secondary)"
            fontFamily="var(--font-mono)"
            fontSize="1"
          >
            {room.code}
          </text>
        </g>
      ))}
      {/* DESIGN.md §9.4: the route is the only glowing element. */}
      <polyline
        points={ROUTE_POINTS}
        fill="none"
        stroke="var(--color-accent)"
        strokeOpacity="0.35"
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#route-glow)"
      />
      <polyline
        points={ROUTE_POINTS}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="0.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="6"
        cy="15"
        r="0.7"
        fill="var(--color-surface-base)"
        stroke="var(--color-accent-secondary)"
        strokeWidth="0.3"
      />
      <circle cx="40" cy="9" r="0.9" fill="var(--color-success)" />
      <circle cx="40" cy="9" r="0.3" fill="var(--color-surface-base)" />
    </svg>
  );
}
