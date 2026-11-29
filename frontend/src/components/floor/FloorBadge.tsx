import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export type FloorBadgeSize = "sm" | "md" | "lg";

interface FloorBadgeProps {
  /** Floor `shortLabel`: "G", "1", "B1". */
  readonly label: string;
  readonly size?: FloorBadgeSize;
  /** Inverted, like a lit signage panel. */
  readonly current?: boolean;
  /** Accent dot, top-right. */
  readonly onRoute?: boolean;
  /** Danger ✕, bottom-right (Admin, Explore). */
  readonly hasBlockage?: boolean;
  readonly className?: string;
}

const SIZE_CLASS: Record<FloorBadgeSize, string> = {
  sm: "size-badge-sm text-caption",
  md: "size-badge-md text-data-sm",
  lg: "size-badge-lg text-data",
};

/**
 * Floor badge — the signature component (DESIGN.md §6.2). Decorative by default: the
 * surrounding element carries the accessible name ("Floor 1, Labs, on your route").
 */
export function FloorBadge({
  label,
  size = "md",
  current = false,
  onRoute = false,
  hasBlockage = false,
  className,
}: FloorBadgeProps) {
  return (
    <span
      aria-hidden="true"
      data-current={current || undefined}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-sm border font-mono font-medium",
        SIZE_CLASS[size],
        current
          ? "border-fg-primary bg-fg-primary text-surface-base"
          : "border-line-strong bg-surface-card text-fg-primary",
        className,
      )}
    >
      {label}
      {onRoute ? (
        <span
          data-testid="floor-badge-route-dot"
          className="absolute -top-1 -right-1 size-dot rounded-full border border-surface-base bg-accent"
        />
      ) : null}
      {hasBlockage ? (
        <span
          data-testid="floor-badge-blockage"
          className="absolute -right-1 -bottom-1 inline-flex size-3 items-center justify-center rounded-full bg-danger text-fg-on-accent"
        >
          <X className="size-2" strokeWidth={3} />
        </span>
      ) : null}
    </span>
  );
}
