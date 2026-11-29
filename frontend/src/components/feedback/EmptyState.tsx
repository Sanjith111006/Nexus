import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description?: ReactNode;
  /** At most one action: the next step the user can take (DESIGN.md §8.2). */
  readonly action?: ReactNode;
  /** `error` turns the icon `danger` for page-level error states (DESIGN.md §8.1). */
  readonly tone?: "default" | "error";
  /** Heading level for the title so it fits the page outline. */
  readonly headingLevel?: 1 | 2 | 3;
  readonly className?: string;
}

/** Empty state (DESIGN.md §6.21). No illustrations or mascots. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "default",
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-4 py-8 text-center",
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className={cn("size-icon-xl", tone === "error" ? "text-danger" : "text-fg-muted")}
      />
      <Heading className="text-h3 text-fg-primary">{title}</Heading>
      {description ? (
        <p className="max-w-prose text-small text-fg-secondary">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
