/**
 * Map edges covered by the app-shell layout (DESIGN.md §10.1–10.3), for `fitInsets` on
 * `FloorPlanMap` / `BuildingScene`: from `bp.md` to `bp.xl` the detail panel is a drawer over
 * the map's right edge; below `bp.md` the bottom sheet's peek covers its bottom edge.
 */
import type { Insets } from "./viewTransform";

/** `size.panel` and `size.sheet.peek` in tokens.css. */
export const DETAIL_DRAWER_PIXELS = 360;
export const SHEET_PEEK_PIXELS = 120;

export interface ShellLayout {
  /** At least `bp.md`: side panels instead of the bottom sheet. */
  readonly isDesktop: boolean;
  /** At least `bp.xl`: the detail panel is inline, not over the map. */
  readonly isWide: boolean;
  readonly detailOpen: boolean;
}

export function mapInsetsForLayout({ isDesktop, isWide, detailOpen }: ShellLayout): Insets | null {
  if (!isDesktop) {
    return { bottom: SHEET_PEEK_PIXELS };
  }
  return !isWide && detailOpen ? { right: DETAIL_DRAWER_PIXELS } : null;
}
