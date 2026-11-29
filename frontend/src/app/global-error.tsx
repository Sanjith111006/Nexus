"use client";

import "@/styles/globals.css";

/**
 * Last-resort boundary for errors in the root layout itself (it replaces the whole document,
 * so providers and the top bar are unavailable here). Plain elements only.
 */
export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main className="mx-auto flex max-w-landing flex-col items-center gap-4 px-4 py-16 text-center">
          <h1 className="text-h1-mobile text-fg-primary md:text-h1">Something went wrong.</h1>
          <p className="text-small text-fg-secondary">
            NEXUS couldn&apos;t load. Try again in a moment.
          </p>
          {error.digest ? (
            <p className="text-caption text-fg-secondary">
              Reference: <code className="font-mono">{error.digest}</code>
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            className="h-control rounded-md bg-accent px-4 text-small font-medium text-fg-on-accent"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
