import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MAIN_CONTENT_ID } from "./SkipLink";

/** Content widths for layout B (DESIGN.md §5.3). */
export type PageWidth = "content" | "landing" | "narrow";

const WIDTH_CLASS: Record<PageWidth, string> = {
  content: "max-w-content",
  landing: "max-w-landing",
  narrow: "max-w-login",
};

interface PageShellProps {
  readonly children: ReactNode;
  readonly width?: PageWidth;
  readonly className?: string;
}

/**
 * Content page layout (DESIGN.md §5.3 B): Landing, Login, Admin, 404.
 * Centred column under the top bar; side padding grows with the breakpoint.
 */
export function PageShell({ children, width = "content", className }: PageShellProps) {
  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      className={cn(
        "mx-auto w-full px-4 py-8 outline-none md:px-6 lg:px-8 lg:py-12",
        WIDTH_CLASS[width],
        className,
      )}
    >
      {children}
    </main>
  );
}
