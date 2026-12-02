"use client";

import { useState, type ReactNode } from "react";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { BottomSheet, type SheetSnap } from "@/components/ui/Sheet";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";
import { MAIN_CONTENT_ID } from "./SkipLink";

interface AppShellProps {
  /** Accessible name of the page region, e.g. "Navigate". */
  readonly label: string;
  /** Task panel (≥ `bp.md`): 320 px at `bp.md`, 360 px from `bp.lg`. Omit for no panel. */
  readonly left?: ReactNode;
  /** Map canvas and its overlays. Fills the remaining space and never scrolls. */
  readonly map: ReactNode;
  /** Detail panel: inline at `bp.xl`, a drawer over the map edge from `bp.md` to `bp.xl`. */
  readonly right?: ReactNode;
  readonly rightLabel?: string;
  readonly rightOpen?: boolean;
  readonly onRightOpenChange?: (open: boolean) => void;
  /**
   * Compact layouts: a card above the map (e.g. From → To). The page passes it only at the
   * breakpoints that need it (Navigate: below `bp.md`; Explore: below `bp.lg`).
   */
  readonly mobileTop?: ReactNode;
  /** Compact layouts: bottom-sheet content (peek / half / full), passed by the page as above. */
  readonly mobileSheet?: ReactNode;
  readonly mobileSheetLabel?: string;
  /** Optional control of the sheet's snap point (e.g. open to half when a place is chosen). */
  readonly sheetSnap?: SheetSnap;
  readonly onSheetSnapChange?: (snap: SheetSnap) => void;
  /**
   * Breakpoint from which the compact pieces (`mobileTop`, `mobileSheet`) are hidden by CSS as
   * well, so the first client render (which assumes a phone) never flashes them on desktop.
   */
  readonly compactUntil?: "md" | "lg";
}

/**
 * Map-page layout (DESIGN.md §5.3 A, §10): full viewport under the top bar, no page scroll,
 * panels scroll internally. Focus order: left panel → map → right panel (DESIGN.md §11.2).
 */
export function AppShell({
  label,
  left,
  map,
  right,
  rightLabel = "Details",
  rightOpen = false,
  onRightOpenChange,
  mobileTop,
  mobileSheet,
  mobileSheetLabel = "Details",
  sheetSnap: controlledSnap,
  onSheetSnapChange,
  compactUntil = "md",
}: AppShellProps) {
  const compactOnly = compactUntil === "md" ? "md:hidden" : "lg:hidden";
  const [ownSnap, setOwnSnap] = useState<SheetSnap>("peek");
  const sheetSnap = controlledSnap ?? ownSnap;
  const setSheetSnap = onSheetSnapChange ?? setOwnSnap;
  const hasRight = right !== undefined && right !== null;

  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      aria-label={label}
      className="relative flex h-[calc(100dvh-var(--spacing-topbar))] overflow-hidden outline-none"
    >
      {left ? (
        <aside
          aria-label={`${label} options`}
          className="z-panel hidden w-panel-md shrink-0 flex-col overflow-y-auto border-r border-line-subtle bg-surface-raised md:flex lg:w-panel"
        >
          {left}
        </aside>
      ) : null}

      <div className="relative min-w-0 flex-1 bg-surface-base">
        {mobileTop ? (
          <div className={cn("absolute inset-x-0 top-0 z-panel p-2", compactOnly)}>{mobileTop}</div>
        ) : null}
        {map}

        {hasRight && onRightOpenChange ? (
          // Positioned by a wrapper: the button's own `relative` would beat an `absolute` class.
          // Top-left: the top-right corner belongs to the map's 2D/3D toggle (DESIGN.md §6.10).
          <div className="absolute top-2 left-2 z-map-overlay hidden md:block xl:hidden">
            <IconButton
              variant="secondary"
              label={
                rightOpen ? `Hide ${rightLabel.toLowerCase()}` : `Show ${rightLabel.toLowerCase()}`
              }
              aria-expanded={rightOpen}
              icon={
                rightOpen ? (
                  <PanelRightClose className="size-icon-md" />
                ) : (
                  <PanelRightOpen className="size-icon-md" />
                )
              }
              onClick={() => onRightOpenChange(!rightOpen)}
            />
          </div>
        ) : null}

        {mobileSheet ? (
          <div className={compactOnly}>
            <BottomSheet label={mobileSheetLabel} snap={sheetSnap} onSnapChange={setSheetSnap}>
              {mobileSheet}
            </BottomSheet>
          </div>
        ) : null}
      </div>

      {hasRight ? (
        // One element: a drawer over the map edge below `bp.xl`, an inline column from `bp.xl`.
        <aside
          aria-label={rightLabel}
          className={cn(
            "absolute inset-y-0 right-0 z-panel w-panel shrink-0 flex-col overflow-y-auto border-l border-line-subtle bg-surface-raised shadow-level-4",
            "xl:static xl:flex xl:shadow-none",
            rightOpen ? "hidden md:flex" : "hidden",
          )}
        >
          {right}
        </aside>
      ) : null}
    </main>
  );
}
