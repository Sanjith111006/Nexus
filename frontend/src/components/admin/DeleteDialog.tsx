"use client";

import { useState } from "react";
import { Banner } from "@/components/feedback/Banner";
import { useToast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { isApiError } from "@/lib/api/errors";

/** `HAS_DEPENDENTS` details (API.md §6.4): counts per dependent kind. */
export function describeDependents(
  details: Readonly<Record<string, unknown>> | null,
): string | null {
  if (!details) return null;
  const parts = Object.entries(details).flatMap(([kind, count]) =>
    typeof count === "number" && count > 0
      ? [`${count} ${count === 1 ? kind.replace(/s$/, "") : kind}`]
      : [],
  );
  if (parts.length === 0) return null;
  const last = parts.pop();
  return parts.length > 0 ? `${parts.join(", ")} and ${last}` : (last ?? null);
}

interface DeleteDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** "floor" */
  readonly entityLabel: string;
  /** "1 — Labs" — the item is always named (DESIGN.md §6.15). */
  readonly itemName: string;
  readonly consequence?: string;
  readonly onConfirm: () => Promise<unknown>;
  readonly onDeleted: () => void;
  /**
   * Nodes only (API.md G4): when the only dependents are edges, offer to delete them too.
   * Returns the call for `deleteEdges=true`.
   */
  readonly onConfirmWithDependents?: () => Promise<unknown>;
}

/** Delete confirmation with the `409 HAS_DEPENDENTS` explanation (PRD §10.6, FR-ADM-04). */
export function DeleteDialog({
  open,
  onOpenChange,
  entityLabel,
  itemName,
  consequence = "This can't be undone.",
  onConfirm,
  onDeleted,
  onConfirmWithDependents,
}: DeleteDialogProps) {
  const { showToast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [blocked, setBlocked] = useState<{ text: string; onlyEdges: boolean } | null>(null);
  const capitalised = entityLabel.charAt(0).toUpperCase() + entityLabel.slice(1);

  async function run(action: () => Promise<unknown>) {
    setDeleting(true);
    try {
      await action();
      showToast({ tone: "success", message: `${capitalised} deleted.` });
      setBlocked(null);
      onDeleted();
    } catch (error) {
      if (isApiError(error) && error.code === "HAS_DEPENDENTS") {
        const counts = describeDependents(error.details);
        const details = error.details ?? {};
        const onlyEdges =
          typeof details.edges === "number" &&
          details.edges > 0 &&
          !(typeof details.locations === "number" && details.locations > 0);
        setBlocked({
          text: counts
            ? `This ${entityLabel} still has ${counts}. Remove them first.`
            : error.message,
          onlyEdges,
        });
      } else {
        showToast({
          tone: "danger",
          message:
            isApiError(error) && error.status < 500 && !error.isServerUnreachable
              ? error.message
              : `Couldn't delete this ${entityLabel}. Try again.`,
        });
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setBlocked(null);
        onOpenChange(next);
      }}
    >
      <DialogContent
        title={`Delete ${entityLabel} ${itemName}?`}
        description={consequence}
        preventClose={deleting}
        actions={
          <>
            <Button variant="secondary" disabled={deleting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {blocked?.onlyEdges && onConfirmWithDependents ? (
              <Button
                variant="danger"
                loading={deleting}
                onClick={() => void run(onConfirmWithDependents)}
              >
                Delete {entityLabel} and its edges
              </Button>
            ) : (
              <Button
                variant="danger"
                loading={deleting}
                disabled={blocked !== null}
                onClick={() => void run(onConfirm)}
              >
                Delete {entityLabel}
              </Button>
            )}
          </>
        }
      >
        {blocked ? (
          <Banner tone="warning" live="alert">
            {blocked.text}
          </Banner>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
