import { cn } from "@/lib/cn";

interface SkeletonProps {
  /** Size/shape classes so the block matches the real content (DESIGN.md §6.20). */
  readonly className?: string;
}

/** Loading placeholder; shimmer is removed under reduced motion (globals.css). */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("block animate-shimmer rounded-md bg-surface-hover", className)}
    />
  );
}

interface SkeletonListProps {
  /** 3–5 rows for panels and lists (DESIGN.md §8.1). */
  readonly rows?: number;
  /** Announced to screen readers, e.g. "Loading buildings". */
  readonly label: string;
  readonly rowClassName?: string;
  readonly className?: string;
}

export function SkeletonList({ rows = 4, label, rowClassName, className }: SkeletonListProps) {
  return (
    <div role="status" aria-label={label} className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className={cn("h-12 w-full", rowClassName)} />
      ))}
    </div>
  );
}
