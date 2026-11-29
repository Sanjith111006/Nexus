"use client";

import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { FloorBadge } from "./FloorBadge";

export interface FloorSelectorFloor {
  readonly id: number;
  readonly level: number;
  readonly shortLabel: string;
  readonly name: string;
  readonly onRoute?: boolean;
  readonly hasBlockage?: boolean;
}

/** DESIGN.md §6.3: beyond this many floors the stack scrolls with a fade at the edges. */
export const MAX_VISIBLE_FLOORS = 6;

interface FloorSelectorProps {
  readonly floors: readonly FloorSelectorFloor[];
  readonly selectedFloorId: number | null;
  readonly onSelect: (floorId: number) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

/** "Floor 1, Labs, on your route" (DESIGN.md §11.1). */
export function floorOptionName(floor: FloorSelectorFloor): string {
  const parts = [`Floor ${floor.shortLabel}`];
  if (floor.name !== floor.shortLabel) {
    parts.push(floor.name);
  }
  if (floor.onRoute) {
    parts.push("on your route");
  }
  if (floor.hasBlockage) {
    parts.push("has a closure");
  }
  return parts.join(", ");
}

/**
 * Floor selector (DESIGN.md §6.3): a vertical stack of floor badges, highest floor at the top
 * like a lift panel. One radio group — ↑/↓ move between floors. Scrolls beyond 6 floors.
 */
export function FloorSelector({
  floors,
  selectedFloorId,
  onSelect,
  disabled = false,
  className,
}: FloorSelectorProps) {
  const ordered = [...floors].sort((a, b) => b.level - a.level);

  function handleChange(value: string) {
    const floor = ordered.find((candidate) => String(candidate.id) === value);
    if (floor) {
      onSelect(floor.id);
    }
  }

  return (
    <RadioGroup.Root
      aria-label="Floor"
      orientation="vertical"
      value={selectedFloorId === null ? "" : String(selectedFloorId)}
      onValueChange={handleChange}
      disabled={disabled}
      className={cn(
        "surface-map-overlay flex max-h-floor-stack flex-col gap-1 overflow-y-auto rounded-md p-1",
        ordered.length > MAX_VISIBLE_FLOORS &&
          "[mask-image:linear-gradient(to_bottom,transparent,black_var(--spacing-2),black_calc(100%-var(--spacing-2)),transparent)]",
        className,
      )}
    >
      {ordered.map((floor) => {
        const current = floor.id === selectedFloorId;
        return (
          <RadioGroup.Item
            key={floor.id}
            value={String(floor.id)}
            aria-label={floorOptionName(floor)}
            className="relative inline-flex shrink-0 items-center justify-center rounded-sm before:absolute before:top-1/2 before:left-1/2 before:min-h-touch before:min-w-touch before:-translate-1/2 before:content-[''] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FloorBadge
              label={floor.shortLabel}
              size="md"
              current={current}
              onRoute={floor.onRoute ?? false}
              hasBlockage={floor.hasBlockage ?? false}
            />
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
