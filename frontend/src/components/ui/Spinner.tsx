import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

interface SpinnerProps {
  readonly size?: "sm" | "md" | "xl";
  /** Visible to screen readers only when given; otherwise the spinner is decorative. */
  readonly label?: string;
  readonly className?: string;
}

const SIZE_CLASS = { sm: "size-icon-sm", md: "size-icon-md", xl: "size-icon-xl" } as const;

export function Spinner({ size = "md", label, className }: SpinnerProps) {
  return (
    <span role={label ? "status" : undefined} className={cn("inline-flex shrink-0", className)}>
      <LoaderCircle
        aria-hidden="true"
        className={cn("animate-spin", SIZE_CLASS[size])}
        strokeWidth={2}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
