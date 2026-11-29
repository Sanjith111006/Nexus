"use client";

import { useId, type ReactNode } from "react";
import { Switch as RadixSwitch } from "radix-ui";
import { cn } from "@/lib/cn";

interface SwitchProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  /** Leading icon (DESIGN.md §6.6). Decorative. */
  readonly icon?: ReactNode;
  /** Shown below the label, e.g. "Included in wheelchair accessible" when locked. */
  readonly helperText?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

/** Labelled switch (DESIGN.md §6.6). The whole row is the click target. */
export function Switch({
  label,
  checked,
  onCheckedChange,
  icon,
  helperText,
  disabled = false,
  className,
}: SwitchProps) {
  const id = useId();
  const helperId = `${id}-helper`;
  return (
    <div className={cn("flex min-h-touch items-center gap-3", className)}>
      {icon ? (
        <span aria-hidden="true" className="inline-flex text-fg-secondary">
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <label
          htmlFor={id}
          className={cn(
            "text-small font-medium",
            disabled ? "cursor-not-allowed text-fg-secondary" : "cursor-pointer text-fg-primary",
          )}
        >
          {label}
        </label>
        {helperText ? (
          <span id={helperId} className="text-caption text-fg-secondary">
            {helperText}
          </span>
        ) : null}
      </div>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={helperText ? helperId : undefined}
        className={cn(
          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-line-strong bg-surface-card p-px",
          "transition-colors motion-instant disabled:cursor-not-allowed disabled:opacity-60",
          "data-[state=checked]:border-accent data-[state=checked]:bg-accent",
        )}
      >
        <RadixSwitch.Thumb
          className={cn(
            "block size-5 rounded-full bg-fg-secondary transition-transform motion-instant",
            "data-[state=checked]:translate-x-4 data-[state=checked]:bg-fg-on-accent",
          )}
        />
      </RadixSwitch.Root>
    </div>
  );
}
