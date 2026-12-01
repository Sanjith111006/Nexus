"use client";

import { LocateFixed, Minus, Plus } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";

interface MapControlsProps {
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onReset: () => void;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  /** "Reset to route" when a route is shown, otherwise "Reset view". */
  readonly resetLabel: string;
  readonly className?: string;
}

/** Zoom in / out / reset stacked as a map overlay (DESIGN.md §6.10). */
export function MapControls({
  onZoomIn,
  onZoomOut,
  onReset,
  canZoomIn,
  canZoomOut,
  resetLabel,
  className,
}: MapControlsProps) {
  return (
    <div
      role="group"
      aria-label="Map zoom"
      className={cn("surface-map-overlay flex flex-col gap-1 rounded-md p-1", className)}
    >
      <IconButton label="Zoom in" icon={<Plus />} onClick={onZoomIn} disabled={!canZoomIn} />
      <IconButton label="Zoom out" icon={<Minus />} onClick={onZoomOut} disabled={!canZoomOut} />
      <IconButton label={resetLabel} icon={<LocateFixed />} onClick={onReset} />
    </div>
  );
}
