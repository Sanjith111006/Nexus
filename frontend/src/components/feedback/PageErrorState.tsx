"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "./EmptyState";

interface PageErrorStateProps {
  readonly title?: string;
  readonly description?: string;
  readonly onRetry?: () => void;
  /** Request ID or error digest shown as a support reference (DESIGN.md §8.2). */
  readonly referenceCode?: string | null;
  readonly headingLevel?: 1 | 2 | 3;
}

/** Page- or panel-level error with Retry (PRD §10.1 "Unexpected error"). */
export function PageErrorState({
  title = "Something went wrong.",
  description = "Try again. If it keeps happening, come back in a few minutes.",
  onRetry,
  referenceCode,
  headingLevel = 1,
}: PageErrorStateProps) {
  return (
    <EmptyState
      tone="error"
      icon={TriangleAlert}
      title={title}
      headingLevel={headingLevel}
      description={
        <>
          {description}
          {referenceCode ? (
            <span className="mt-2 block text-caption text-fg-secondary">
              Reference: <code className="font-mono">{referenceCode}</code>
            </span>
          ) : null}
        </>
      }
      action={
        onRetry ? (
          <Button
            variant="secondary"
            leadingIcon={<RotateCw className="size-icon-sm" />}
            onClick={onRetry}
          >
            Try again
          </Button>
        ) : undefined
      }
    />
  );
}
