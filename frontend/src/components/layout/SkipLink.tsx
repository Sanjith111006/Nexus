export const MAIN_CONTENT_ID = "main-content";

/** First focusable element on every page (DESIGN.md §7.1, §11.2). */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only z-skip-link rounded-md bg-accent px-4 py-2 text-small font-semibold text-fg-on-accent no-underline focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Skip to main content
    </a>
  );
}
