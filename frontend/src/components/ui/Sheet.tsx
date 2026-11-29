"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";

/* ------------------------------------------------------------------------------------------ */
/* Bottom sheet — mobile map pages (DESIGN.md §6.16)                                           */
/* ------------------------------------------------------------------------------------------ */

export type SheetSnap = "peek" | "half" | "full";

const SNAP_ORDER: readonly SheetSnap[] = ["peek", "half", "full"];

/** How far the sheet is pushed down for each snap point, as a CSS length. */
const SNAP_OFFSET: Record<SheetSnap, string> = {
  peek: "calc(100% - var(--spacing-sheet-peek))",
  half: "50%",
  full: "0%",
};

/** Drag distance (px) needed to move one snap point. */
const DRAG_THRESHOLD_PX = 48;

interface BottomSheetProps {
  /** Accessible name, e.g. "Route details". */
  readonly label: string;
  readonly snap: SheetSnap;
  readonly onSnapChange: (snap: SheetSnap) => void;
  readonly children: ReactNode;
  readonly className?: string;
}

function nextSnap(current: SheetSnap, direction: 1 | -1): SheetSnap {
  const index = SNAP_ORDER.indexOf(current);
  return SNAP_ORDER[Math.min(Math.max(index + direction, 0), SNAP_ORDER.length - 1)] ?? current;
}

/**
 * Non-modal sheet over the map with peek / half / full snap points. Drag the handle, or focus it
 * and use ↑/↓ (Enter cycles). Content scrolls only at full snap.
 * Place it inside a `relative` container that covers the area below the top bar.
 */
export function BottomSheet({ label, snap, onSnapChange, children, className }: BottomSheetProps) {
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const dragStart = useRef<number | null>(null);
  const suppressClick = useRef(false);

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (dragStart.current !== null) {
      setDragOffset(event.clientY - dragStart.current);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const offset = dragOffset ?? 0;
    // A drag also ends in a click event; remember to ignore it.
    suppressClick.current = offset !== 0;
    dragStart.current = null;
    setDragOffset(null);
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (Math.abs(offset) >= DRAG_THRESHOLD_PX) {
      onSnapChange(nextSnap(snap, offset < 0 ? 1 : -1));
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      onSnapChange(nextSnap(snap, 1));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onSnapChange(nextSnap(snap, -1));
    }
  }

  function handleClick() {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onSnapChange(snap === "full" ? "peek" : nextSnap(snap, 1));
  }

  const transform =
    dragOffset === null
      ? `translateY(${SNAP_OFFSET[snap]})`
      : `translateY(calc(${SNAP_OFFSET[snap]} + ${dragOffset}px))`;

  return (
    <section
      aria-label={label}
      data-snap={snap}
      style={{ transform }}
      className={cn(
        "absolute inset-x-0 bottom-0 z-sheet flex h-full flex-col rounded-t-lg border border-b-0 border-line-strong bg-surface-raised shadow-level-4",
        "pb-[env(safe-area-inset-bottom)]",
        dragOffset === null && "transition-transform motion-base",
        className,
      )}
    >
      <button
        type="button"
        aria-label={`${label}: ${snap === "full" ? "collapse" : "expand"}`}
        aria-expanded={snap !== "peek"}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        className="flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center rounded-t-lg"
      >
        <span
          aria-hidden="true"
          className="h-sheet-handle-h w-sheet-handle-w rounded-full bg-line-strong"
        />
      </button>
      <div
        className={cn(
          "min-h-0 flex-1 px-4 pb-4",
          snap === "full" ? "overflow-y-auto" : "overflow-hidden",
        )}
      >
        {children}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Side drawer — Admin edit forms (DESIGN.md §6.16, §10.4)                                     */
/* ------------------------------------------------------------------------------------------ */

interface SideDrawerProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  /** Blocks closing while a save is in progress. */
  readonly preventClose?: boolean;
}

/** Modal drawer from the right (640 px; full screen below `bp.lg`). */
export function SideDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  preventClose = false,
}: SideDrawerProps) {
  function block(event: Event) {
    if (preventClose) {
      event.preventDefault();
    }
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-dialog bg-scrim" />
        <RadixDialog.Content
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          {...(description ? {} : { "aria-describedby": undefined })}
          className="fixed inset-y-0 right-0 z-dialog flex w-full flex-col border-l border-line-strong bg-surface-raised shadow-level-4 lg:max-w-drawer"
        >
          <div className="flex items-start gap-4 border-b border-line-subtle p-6">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <RadixDialog.Title className="text-h3 text-fg-primary">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-small text-fg-secondary">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close asChild disabled={preventClose}>
              <IconButton label="Close" size="sm" icon={<X className="size-icon-md" />} />
            </RadixDialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
          {footer ? (
            <div className="flex flex-wrap justify-end gap-3 border-t border-line-subtle px-6 py-4">
              {footer}
            </div>
          ) : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
