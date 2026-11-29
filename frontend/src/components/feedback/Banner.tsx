import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type FeedbackTone = "info" | "success" | "warning" | "danger";

/** Icon per tone — state is never shown by colour alone (DESIGN.md §2 principle 4). */
export const TONE_ICON: Record<FeedbackTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

const TONE_CLASS: Record<FeedbackTone, { surface: string; icon: string }> = {
  info: {
    surface: "border-accent-secondary bg-accent-secondary/12",
    icon: "text-accent-secondary",
  },
  success: { surface: "border-success bg-success/12", icon: "text-success" },
  warning: { surface: "border-warning bg-warning/12", icon: "text-warning" },
  danger: { surface: "border-danger bg-danger/12", icon: "text-danger" },
};

interface BannerProps {
  readonly tone: FeedbackTone;
  readonly children: ReactNode;
  readonly title?: string;
  /** Optional single action, e.g. a Retry button. */
  readonly action?: ReactNode;
  /**
   * `alert` interrupts screen readers (errors appearing after an action); `status` is polite;
   * `none` for banners that are part of the page from the start.
   */
  readonly live?: "alert" | "status" | "none";
  readonly className?: string;
  readonly id?: string;
  readonly tabIndex?: number;
}

/** Inline alert (DESIGN.md §6.18): tinted semantic surface, solid icon, message, optional action. */
export function Banner({
  tone,
  children,
  title,
  action,
  live = "none",
  className,
  id,
  tabIndex,
}: BannerProps) {
  const Icon = TONE_ICON[tone];
  const toneClass = TONE_CLASS[tone];
  return (
    <div
      id={id}
      tabIndex={tabIndex}
      role={live === "none" ? undefined : live}
      className={cn(
        "flex w-full items-start gap-3 rounded-md border border-l-4 px-4 py-3",
        toneClass.surface,
        className,
      )}
    >
      <Icon aria-hidden="true" className={cn("mt-px size-icon-md shrink-0", toneClass.icon)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-small text-fg-primary">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
