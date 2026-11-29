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
  if (points.length === 0) {
    return null;
  }

  let minX = points[0]!.x;
  let maxX = minX;
  let minY = points[0]!.y;
  let maxY = minY;
  for (const point of points.slice(1)) {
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

/** Fits plan-space bounds inside a viewport, preserving aspect ratio. */
export function fitBounds(bounds: Bounds, viewport: { readonly width: number; readonly height: number }): ViewTransform {
  const width = Math.max(MIN_DIMENSION, bounds.maxX - bounds.minX);
  const height = Math.max(MIN_DIMENSION, bounds.maxY - bounds.minY);
  const scale = Math.min(viewport.width / width, viewport.height / height);
  const centreX = (bounds.minX + bounds.maxX) / 2;
  const centreY = (bounds.minY + bounds.maxY) / 2;
  return {
    scale,
    translateX: viewport.width / 2 - centreX * scale,
    translateY: viewport.height / 2 - centreY * scale,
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

/** Zooms around a screen-space anchor so the point under the pointer does not jump. */
export function zoomAt(transform: ViewTransform, anchor: Point, requestedScale: number, minScale: number): ViewTransform {
  const scale = Math.min(MAX_PIXELS_PER_METER, Math.max(minScale * MIN_ZOOM, requestedScale));
  const ratio = scale / transform.scale;
  return {
    scale,
    translateX: anchor.x - (anchor.x - transform.translateX) * ratio,
    translateY: anchor.y - (anchor.y - transform.translateY) * ratio,
  };
}

export function toSvgTransform(transform: ViewTransform): string {
  return `translate(${transform.translateX} ${transform.translateY}) scale(${transform.scale})`;
}
