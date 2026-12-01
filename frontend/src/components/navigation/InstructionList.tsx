"use client";

import {
  ArrowUp,
  CircleDot,
  CornerUpLeft,
  CornerUpRight,
  MapPin,
  MoveUpLeft,
  MoveUpRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { GlyphIcon } from "@/components/map2d/glyphs";
import type { Floor, Instruction, InstructionKind } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDistance, formatDistanceSpoken } from "@/lib/format";

const ICON_CLASS = "size-icon-md shrink-0";

function KindIcon({ kind }: { readonly kind: InstructionKind }): ReactNode {
  switch (kind) {
    case "START":
      return <CircleDot aria-hidden="true" className={cn(ICON_CLASS, "text-accent-secondary")} />;
    case "STRAIGHT":
      return <ArrowUp aria-hidden="true" className={ICON_CLASS} />;
    case "LEFT":
      return <CornerUpLeft aria-hidden="true" className={ICON_CLASS} />;
    case "RIGHT":
      return <CornerUpRight aria-hidden="true" className={ICON_CLASS} />;
    case "SLIGHT_LEFT":
      return <MoveUpLeft aria-hidden="true" className={ICON_CLASS} />;
    case "SLIGHT_RIGHT":
      return <MoveUpRight aria-hidden="true" className={ICON_CLASS} />;
    case "STAIRS_UP":
    case "STAIRS_DOWN":
      return <GlyphIcon name="stairs" className={ICON_CLASS} />;
    case "ELEVATOR_UP":
    case "ELEVATOR_DOWN":
      return <GlyphIcon name="elevator" className={ICON_CLASS} />;
    case "ARRIVE":
      return (
        <MapPin aria-hidden="true" className={cn(ICON_CLASS, "fill-success text-surface-base")} />
      );
  }
}

export function isFloorChange(kind: InstructionKind): boolean {
  return (
    kind === "STAIRS_UP" ||
    kind === "STAIRS_DOWN" ||
    kind === "ELEVATOR_UP" ||
    kind === "ELEVATOR_DOWN"
  );
}

interface InstructionListProps {
  readonly instructions: readonly Instruction[];
  readonly floors: readonly Floor[];
  readonly selectedIndex: number | null;
  /** Focuses that step's segment on the map and switches floor if needed (DESIGN.md §6.9). */
  readonly onSelect: (index: number) => void;
}

/**
 * Step-by-step instructions (DESIGN.md §6.9). A normal ordered list for screen readers; floor
 * changes are set apart as chapters and show the floor you go to.
 */
export function InstructionList({
  instructions,
  floors,
  selectedIndex,
  onSelect,
}: InstructionListProps) {
  const floorsById = new Map(floors.map((floor) => [floor.id, floor]));
  return (
    <ol aria-label="Directions" className="flex flex-col">
      {instructions.map((step) => {
        const selected = step.index === selectedIndex;
        const floorChange = isFloorChange(step.kind);
        const target = step.targetFloorId === null ? undefined : floorsById.get(step.targetFloorId);
        const arrive = step.kind === "ARRIVE";
        return (
          <li
            key={step.index}
            className={cn(floorChange && "my-4 border-y border-line-subtle py-2")}
          >
            <button
              type="button"
              aria-current={selected ? "step" : undefined}
              onClick={() => onSelect(step.index)}
              className={cn(
                "flex w-full items-start gap-3 rounded-md border-l-3 px-3 py-2 text-left transition-colors motion-instant",
                selected
                  ? "border-accent bg-surface-selected"
                  : "border-transparent hover:bg-surface-hover",
              )}
            >
              <span className="pt-px text-fg-secondary">
                <KindIcon kind={step.kind} />
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 text-fg-primary",
                  arrive ? "text-body-strong" : "text-body",
                )}
              >
                {step.text}
              </span>
              {target ? <FloorBadge label={target.shortLabel} size="sm" /> : null}
              {step.distanceMeters > 0 ? (
                <span className="shrink-0 pt-px font-mono text-data-sm text-fg-secondary figures-tabular">
                  <span aria-hidden="true">{formatDistance(step.distanceMeters)}</span>
                  <span className="sr-only">, {formatDistanceSpoken(step.distanceMeters)}</span>
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The route nodes a step covers: from the step's node up to the next step's node. Used to
 * frame the step on the map (`focusNodeIds`).
 */
export function stepNodeIds(
  routeNodeIds: readonly number[],
  instructions: readonly Instruction[],
  index: number,
): readonly number[] {
  const step = instructions[index];
  if (!step) return [];
  const start = routeNodeIds.indexOf(step.nodeId);
  if (start < 0) return [step.nodeId];
  const next = instructions[index + 1];
  const end = next ? routeNodeIds.indexOf(next.nodeId, start) : routeNodeIds.length - 1;
  return routeNodeIds.slice(start, Math.max(end, start) + 1);
}
