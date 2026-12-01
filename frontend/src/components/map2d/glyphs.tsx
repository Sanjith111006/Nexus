/**
 * Custom map glyphs (DESIGN.md §6.11, DD3): ISO 7001-style pictograms drawn on a 24-unit grid
 * with the same 2-unit stroke as Lucide, coloured through `currentColor`. They are SVG
 * fragments so the map can place them in screen space; `GlyphIcon` wraps one for HTML use
 * (the legend). Kept as components rather than `public/icons/*.svg` files so they inherit the
 * token colour of their parent.
 */
import type { ReactNode } from "react";

export type MapGlyphName = "elevator" | "stairs" | "entrance" | "restroom" | "facility";

const GLYPH_PATHS: Record<MapGlyphName, ReactNode> = {
  elevator: (
    <>
      <path d="M5 3h14v18H5z" />
      <path d="M9 10l3-3 3 3" />
      <path d="M9 14l3 3 3-3" />
    </>
  ),
  stairs: <path d="M3 20h5v-5h4v-5h4V5h5" />,
  entrance: (
    <>
      <path d="M13 3h6v18h-6" />
      <path d="M3 12h11" />
      <path d="M10 8l4 4-4 4" />
    </>
  ),
  restroom: (
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M9 9h6v6h-1.5v6h-3v-6H9z" />
    </>
  ),
  facility: <path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.2l-5.4 3.1 1.3-6-4.6-4.1 6.1-.6z" />,
};

const GLYPH_GRID = 24;

interface MapGlyphProps {
  readonly name: MapGlyphName;
  /** Centre of the glyph in the parent SVG's coordinates. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly className?: string;
}

/** A glyph inside an existing SVG, centred on (x, y). */
export function MapGlyph({ name, x, y, size, className }: MapGlyphProps) {
  const scale = size / GLYPH_GRID;
  return (
    <g
      aria-hidden="true"
      transform={`translate(${x - size / 2} ${y - size / 2}) scale(${scale})`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {GLYPH_PATHS[name]}
    </g>
  );
}

/** A glyph as a standalone inline icon for HTML content (legend rows). */
export function GlyphIcon({
  name,
  className,
}: {
  readonly name: MapGlyphName;
  readonly className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${GLYPH_GRID} ${GLYPH_GRID}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {GLYPH_PATHS[name]}
    </svg>
  );
}
