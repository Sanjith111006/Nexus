"use client";

import type { ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

export interface SegmentOption<V extends string> {
  readonly value: V;
  readonly label: string;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
}

interface SegmentedControlProps<V extends string> {
  /** Accessible name of the group, e.g. "Algorithm". */
  readonly label: string;
  readonly options: readonly SegmentOption<V>[];
  readonly value: V;
  readonly onValueChange: (value: V) => void;
  readonly size?: "sm" | "md";
  readonly fullWidth?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
}

/**
 * Segmented control (DESIGN.md §6.7) — 2D/3D, A* / Dijkstra, Log in / Register.
 * A radio group for keyboard and screen readers; the selected segment has a background,
 * accent text and a 2 px underline, so selection is not shown by colour alone.
 */
export function SegmentedControl<V extends string>({
  label,
  options,
  value,
  onValueChange,
  size = "md",
  fullWidth = false,
  disabled = false,
  className,
}: SegmentedControlProps<V>) {
  function handleChange(next: string) {
    const option = options.find((candidate) => candidate.value === next);
    if (option) {
      onValueChange(option.value);
    }
  }

  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={handleChange}
      orientation="horizontal"
      loop
      disabled={disabled}
      className={cn(
        "inline-flex rounded-md border border-line-strong bg-surface-card p-1",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "relative inline-flex flex-1 items-center justify-center gap-2 rounded-sm border-b-2 border-transparent px-3",
            "text-small font-medium whitespace-nowrap text-fg-secondary transition-colors motion-instant",
            "enabled:hover:text-fg-primary disabled:cursor-not-allowed disabled:text-fg-muted",
            "data-[state=checked]:border-accent data-[state=checked]:bg-surface-selected data-[state=checked]:text-accent",
            size === "sm" ? "h-6" : "h-8",
          )}
        >
          {option.icon ? (
            <span aria-hidden="true" className="inline-flex">
              {option.icon}
            </span>
          ) : null}
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
