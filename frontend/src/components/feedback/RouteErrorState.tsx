"use client";

import { PageShell } from "@/components/layout/PageShell";
import { PageErrorState } from "./PageErrorState";

interface RouteErrorStateProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

/**
 * Body of each page's `error.tsx` boundary (AGENTS.md §8: one error boundary per page).
 * Shows the generic message with Retry and a reference code — never the error text itself.
 */
export function RouteErrorState({ error, reset }: RouteErrorStateProps) {
  return (
    <PageShell width="landing">
      <PageErrorState onRetry={reset} referenceCode={error.digest ?? null} />
    </PageShell>
  );
}
