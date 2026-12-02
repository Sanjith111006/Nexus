"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { Tooltip } from "./Tooltip";

const iconButtonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center rounded-md border",
    "transition-colors motion-instant disabled:cursor-not-allowed disabled:text-fg-muted",
    "before:absolute before:top-1/2 before:left-1/2 before:size-full before:min-h-touch before:min-w-touch before:-translate-1/2 before:content-['']",
  ],
  {
    variants: {
      variant: {
        ghost:
          "border-transparent text-fg-secondary enabled:hover:bg-surface-hover enabled:hover:text-fg-primary",
        secondary:
          "border-line-strong bg-surface-card text-fg-primary enabled:hover:bg-surface-hover",
        /** Delete/Block triggers in tables (DESIGN.md §6.1 "Danger ghost"). */
        dangerGhost: "border-transparent text-danger enabled:hover:bg-danger/12",
      },
      size: { sm: "size-control-sm", md: "size-control", lg: "size-control-lg" },
    },
    defaultVariants: { variant: "ghost", size: "md" },
  },
);

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "aria-label"
> {
  /** Accessible name, also shown as the tooltip (DESIGN.md §6.1 Icon). */
  readonly label: string;
  readonly icon: ReactNode;
  readonly variant?: "ghost" | "secondary" | "dangerGhost";
  readonly size?: "sm" | "md" | "lg";
  /** Hide the tooltip, e.g. when the label is already visible next to the button. */
  readonly hideTooltip?: boolean;
  readonly ref?: Ref<HTMLButtonElement>;
}

export function IconButton({
  label,
  icon,
  variant,
  size,
  hideTooltip = false,
  className,
  type,
  ref,
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      ref={ref}
      type={type ?? "button"}
      aria-label={label}
      className={cn(iconButtonVariants({ variant, size }), className)}
      {...rest}
    >
      <span aria-hidden="true" className="inline-flex">
        {icon}
      </span>
    </button>
  );
  return hideTooltip ? button : <Tooltip content={label}>{button}</Tooltip>;
}
