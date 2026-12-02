export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface ViewTransform {
  readonly scale: number;
  readonly translateX: number;
  readonly translateY: number;
}

export const MIN_ZOOM = 2 / 3;
export const MAX_PIXELS_PER_METER = 80;
export const DEFAULT_ROUTE_PADDING_METERS = 3;

const MIN_DIMENSION = 0.000_001;

/** Bounds that include all supplied points, or null when no geometry is present. */
export function boundsForPoints(points: readonly Point[]): Bounds | null {
  const [first, ...rest] = points;
  if (first === undefined) {
    return null;
  }

  let minX = first.x;
  let maxX = first.x;
  let minY = first.y;
  let maxY = first.y;
  for (const point of rest) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY };
}

/** Expands bounds while retaining its centre. Useful when fitting a route segment. */
export function expandBounds(bounds: Bounds, paddingMeters = DEFAULT_ROUTE_PADDING_METERS): Bounds {
  const padding = Math.max(0, paddingMeters);
  return {
    minX: bounds.minX - padding,
    minY: bounds.minY - padding,
    maxX: bounds.maxX + padding,
    maxY: bounds.maxY + padding,
  };
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** Fits plan-space bounds inside a viewport, preserving aspect ratio. */
export function fitBounds(bounds: Bounds, viewport: Viewport): ViewTransform {
  return fitBoundsPadded(bounds, viewport, 0);
}

/**
 * Fits bounds inside the viewport minus a screen-space margin on every side (DESIGN.md §9.3:
 * the route segment is framed with `space.12` padding). The scale never exceeds the zoom-in
 * limit, so a very short segment does not fill the screen with one corridor.
 */
export function fitBoundsPadded(
  bounds: Bounds,
  viewport: Viewport,
  paddingPixels: number,
  insets: Insets = NO_INSETS,
): ViewTransform {
  // The visible area is the viewport minus edges covered by panels or sheets (never < 1/3).
  const left = clampInset(insets.left, viewport.width);
  const right = clampInset(insets.right, viewport.width);
  const top = clampInset(insets.top, viewport.height);
  const bottom = clampInset(insets.bottom, viewport.height);
  const areaWidth = Math.max(MIN_DIMENSION, viewport.width - left - right);
  const areaHeight = Math.max(MIN_DIMENSION, viewport.height - top - bottom);
  const padding = Math.max(0, Math.min(paddingPixels, areaWidth / 4, areaHeight / 4));
  const innerWidth = Math.max(MIN_DIMENSION, areaWidth - 2 * padding);
  const innerHeight = Math.max(MIN_DIMENSION, areaHeight - 2 * padding);
  const width = Math.max(MIN_DIMENSION, bounds.maxX - bounds.minX);
  const height = Math.max(MIN_DIMENSION, bounds.maxY - bounds.minY);
  const scale = Math.min(MAX_PIXELS_PER_METER, innerWidth / width, innerHeight / height);
  const centreX = (bounds.minX + bounds.maxX) / 2;
  const centreY = (bounds.minY + bounds.maxY) / 2;
  return {
    scale,
    translateX: left + areaWidth / 2 - centreX * scale,
    translateY: top + areaHeight / 2 - centreY * scale,
  };
}

/** Screen pixels covered on each edge of the map by panels, drawers or sheets. */
export interface Insets {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

export const NO_INSETS: Insets = {};
const MAX_INSET_FRACTION = 2 / 3;

function clampInset(value: number | undefined, size: number): number {
  return Math.max(0, Math.min(value ?? 0, size * MAX_INSET_FRACTION));
}

/**
 * Grows bounds around their centre to at least `minSpan` metres in each direction, so framing a
 * short route segment keeps nearby rooms and corridors in view.
 */
export function ensureMinimumSpan(bounds: Bounds, minSpan: number): Bounds {
  const growX = Math.max(0, minSpan - (bounds.maxX - bounds.minX)) / 2;
  const growY = Math.max(0, minSpan - (bounds.maxY - bounds.minY)) / 2;
  return {
    minX: bounds.minX - growX,
    minY: bounds.minY - growY,
    maxX: bounds.maxX + growX,
    maxY: bounds.maxY + growY,
  };
}

/** Plan metres → screen pixels. */
export function project(transform: ViewTransform, point: Point): Point {
  return {
    x: point.x * transform.scale + transform.translateX,
    y: point.y * transform.scale + transform.translateY,
  };
}

/** Screen pixels → plan metres. */
export function unproject(transform: ViewTransform, point: Point): Point {
  return {
    x: (point.x - transform.translateX) / transform.scale,
    y: (point.y - transform.translateY) / transform.scale,
  };
}

/** Applies a pan while keeping the zoom unchanged. */
export function pan(transform: ViewTransform, delta: Point): ViewTransform {
  return {
    ...transform,
    translateX: transform.translateX + delta.x,
    translateY: transform.translateY + delta.y,
  };
}

/**
 * Zooms around a screen-space anchor so the point under the pointer does not jump.
 * `minScale` is the scale at which the whole floor fits; the view may zoom out to 1.5× that
 * and in to 1 m ≈ 80 px (DESIGN.md §9.3).
 */
export function zoomAt(
  transform: ViewTransform,
  anchor: Point,
  requestedScale: number,
  minScale: number,
): ViewTransform {
  const scale = Math.min(MAX_PIXELS_PER_METER, Math.max(minScale * MIN_ZOOM, requestedScale));
  const ratio = scale / transform.scale;
  return {
    scale,
    translateX: anchor.x - (anchor.x - transform.translateX) * ratio,
    translateY: anchor.y - (anchor.y - transform.translateY) * ratio,
  };
}

/** Multiplies the zoom by `factor` around `anchor` (e.g. the viewport centre for +/- keys). */
export function zoomBy(
  transform: ViewTransform,
  anchor: Point,
  factor: number,
  minScale: number,
): ViewTransform {
  return zoomAt(transform, anchor, transform.scale * factor, minScale);
}

export function toSvgTransform(transform: ViewTransform): string {
  return `translate(${transform.translateX} ${transform.translateY}) scale(${transform.scale})`;
}
