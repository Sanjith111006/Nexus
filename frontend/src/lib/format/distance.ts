/**
 * Distance formatting (DESIGN.md §4.3, §13). The only place distances are rounded or labelled.
 * User-facing distances are whole metres; numbers and units are separated by a thin space.
 */

export const THIN_SPACE = " ";

export interface FormattedQuantity {
  /** The number as displayed, e.g. "42". */
  readonly value: string;
  /** The unit, rendered in secondary text by callers that style it separately. */
  readonly unit: string;
}

const LOCALE = "en-GB";
const wholeNumber = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

function wholeMetres(distanceMeters: number): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return 0;
  }
  return Math.round(distanceMeters);
}

export function formatDistanceParts(distanceMeters: number): FormattedQuantity {
  return { value: wholeNumber.format(wholeMetres(distanceMeters)), unit: "m" };
}

/** `42 m` (with a thin space). */
export function formatDistance(distanceMeters: number): string {
  const { value, unit } = formatDistanceParts(distanceMeters);
  return `${value}${THIN_SPACE}${unit}`;
}

/** Screen-reader wording: `42 metres`, `1 metre`. */
export function formatDistanceSpoken(distanceMeters: number): string {
  const metres = wholeMetres(distanceMeters);
  return metres === 1 ? "1 metre" : `${wholeNumber.format(metres)} metres`;
}
