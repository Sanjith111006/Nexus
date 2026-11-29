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
  /** Task panel (≥ `bp.md`): 320 px at `bp.md`, 360 px from `bp.lg`. */
  readonly left: ReactNode;
  /** Map canvas and its overlays. Fills the remaining space and never scrolls. */
  readonly map: ReactNode;
  /** Detail panel: inline at `bp.xl`, a drawer over the map edge from `bp.md` to `bp.xl`. */
  readonly right?: ReactNode;
  readonly rightLabel?: string;
  readonly rightOpen?: boolean;
  readonly onRightOpenChange?: (open: boolean) => void;
  /** Below `bp.md`: a card above the map (e.g. From → To). */
  readonly mobileTop?: ReactNode;
  /** Below `bp.md`: bottom-sheet content (peek / half / full). */
  readonly mobileSheet?: ReactNode;
  readonly mobileSheetLabel?: string;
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
}: AppShellProps) {
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");
  const hasRight = right !== undefined && right !== null;

  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      aria-label={label}
      className="relative flex h-[calc(100dvh-var(--spacing-topbar))] overflow-hidden outline-none"
    >
      <aside
        aria-label={`${label} options`}
        className="z-panel hidden w-panel-md shrink-0 flex-col overflow-y-auto border-r border-line-subtle bg-surface-raised md:flex lg:w-panel"
      >
        {left}
      </aside>

      <div className="relative min-w-0 flex-1 bg-surface-base">
        {mobileTop ? (
          <div className="absolute inset-x-0 top-0 z-panel p-2 md:hidden">{mobileTop}</div>
        ) : null}
        {map}

        {hasRight && onRightOpenChange ? (
          <IconButton
            variant="secondary"
            className={cn(
              "absolute top-2 right-2 z-sheet hidden md:inline-flex xl:hidden",
              // Keep the toggle beside the open drawer instead of under it.
              rightOpen && "md:right-[calc(var(--spacing-panel)+var(--spacing-2))]",
            )}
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
        ) : null}

        {mobileSheet ? (
          <div className="md:hidden">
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
