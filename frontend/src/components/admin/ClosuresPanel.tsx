"use client";

import { useState } from "react";
import { Ban, CircleCheck, History, LockOpen, RotateCw } from "lucide-react";
import { GlyphIcon } from "@/components/map2d/glyphs";
import { Banner } from "@/components/feedback/Banner";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { StatusChip } from "@/components/feedback/StatusChip";
import { useToast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { FormField } from "@/components/ui/FormField";
import { useApiResource } from "@/hooks/useApiResource";
import {
  blockEdge,
  getClosures,
  listObstacles,
  setEdgeAvailability,
  unblockEdge,
} from "@/lib/api/admin";
import { isApiError } from "@/lib/api/errors";
import type { AdminEdge, AdminNode } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { DataTable } from "./DataTable";
import { EntityCombobox } from "./EntityCombobox";
import { edgeDisplayName } from "./entityDefinitions";

export const BLOCK_REASON_MAX_LENGTH = 200;

export const CLOSURE_MESSAGES = {
  allOpen: "All corridors are open.",
  loadFailed: "Couldn't load closures.",
  actionFailed: "That didn't work. Nothing was changed — try again.",
} as const;

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** "2 corridors closed · 1 elevator unavailable" (DESIGN.md §12.6). */
export function closureSummary(blocked: number, unavailable: number): string {
  if (blocked === 0 && unavailable === 0) return CLOSURE_MESSAGES.allOpen;
  const parts: string[] = [];
  if (blocked > 0) parts.push(`${plural(blocked, "corridor", "corridors")} closed`);
  if (unavailable > 0) parts.push(`${plural(unavailable, "elevator", "elevators")} unavailable`);
  return parts.join(" · ");
}

function recalculated(count: number): string {
  return count === 0
    ? "No active routes were affected."
    : `${plural(count, "active route is", "active routes are")} being recalculated.`;
}

interface ClosuresPanelProps {
  readonly buildingId: number;
  readonly edges: readonly AdminEdge[];
  readonly nodes: readonly AdminNode[];
  /** Re-fetch the page's edge list after a change (statuses live on edges). */
  readonly onChanged: () => void;
}

type Pending = { readonly kind: "block" } | { readonly kind: "elevator" } | null;

/**
 * Admin Closures tab (IMPLEMENTATION_PLAN T17.5, PRD §6.6, DESIGN.md §12.6): what is closed
 * now, one-click reopen, block with a reason, elevator availability and the history. No
 * optimistic updates — the screen changes only after the server confirms (DESIGN.md §9.8).
 */
export function ClosuresPanel({ buildingId, edges, nodes, onChanged }: ClosuresPanelProps) {
  const { showToast } = useToast();
  const [revision, setRevision] = useState(0);
  const closures = useApiResource(`closures:${buildingId}:${revision}`, (signal) =>
    getClosures(buildingId, signal),
  );
  const history = useApiResource(`obstacles:${buildingId}:${revision}`, (signal) =>
    listObstacles(buildingId, signal),
  );
  const [pending, setPending] = useState<Pending>(null);
  const [busyEdgeId, setBusyEdgeId] = useState<number | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const name = (edge: Pick<AdminEdge, "label" | "sourceNodeId" | "targetNodeId">) =>
    edgeDisplayName(edge, nodes);

  function refresh() {
    setRevision((value) => value + 1);
    onChanged();
  }

  function failure(error: unknown) {
    showToast({
      tone: "danger",
      message:
        isApiError(error) && error.status >= 400 && error.status < 500
          ? error.message
          : CLOSURE_MESSAGES.actionFailed,
    });
  }

  async function reopen(edge: AdminEdge) {
    setBusyEdgeId(edge.id);
    try {
      await unblockEdge(edge.id);
      showToast({ tone: "success", message: `${name(edge)} reopened.` });
      refresh();
    } catch (error) {
      failure(error);
    } finally {
      setBusyEdgeId(null);
    }
  }

  async function makeAvailable(edge: AdminEdge) {
    setBusyEdgeId(edge.id);
    try {
      await setEdgeAvailability(edge.id, true);
      showToast({ tone: "success", message: `${name(edge)} is available again.` });
      refresh();
    } catch (error) {
      failure(error);
    } finally {
      setBusyEdgeId(null);
    }
  }

  async function confirmPending() {
    const edge = edges.find((candidate) => candidate.id === choice);
    if (!edge || !pending) return;
    setSubmitting(true);
    try {
      const result =
        pending.kind === "block"
          ? await blockEdge(edge.id, reason.trim() || null)
          : await setEdgeAvailability(edge.id, false);
      showToast({
        tone: "success",
        message: `${name(edge)} ${pending.kind === "block" ? "closed" : "marked unavailable"}. ${recalculated(result.affectedRouteCount)}`,
      });
      closeDialog();
      refresh();
    } catch (error) {
      failure(error);
    } finally {
      setSubmitting(false);
    }
  }

  function openDialog(kind: "block" | "elevator") {
    setChoice(null);
    setReason("");
    setPending({ kind });
  }

  function closeDialog() {
    setPending(null);
    setChoice(null);
    setReason("");
  }

  const blockable = edges.filter((edge) => !edge.blocked && edge.type !== "ELEVATOR");
  const elevators = edges.filter(
    (edge) => edge.type === "ELEVATOR" && edge.available && !edge.blocked,
  );
  const options = (pending?.kind === "elevator" ? elevators : blockable).map((edge) => ({
    id: edge.id,
    primary: name(edge),
    secondary: edge.type.charAt(0) + edge.type.slice(1).toLowerCase(),
  }));
  const chosen = edges.find((edge) => edge.id === choice) ?? null;
  const data = closures.data;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="closures-now" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="closures-now" className="text-h2 text-fg-primary">
            Current closures
          </h2>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button
              variant="secondary"
              leadingIcon={<GlyphIcon name="elevator" className="size-icon-sm" />}
              onClick={() => openDialog("elevator")}
            >
              Mark elevator unavailable
            </Button>
            <Button
              variant="primary"
              leadingIcon={<Ban className="size-icon-sm" />}
              onClick={() => openDialog("block")}
            >
              Block a corridor
            </Button>
          </div>
        </div>

        {closures.status === "error" && !data ? (
          <Banner
            tone="danger"
            live="alert"
            action={
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<RotateCw className="size-icon-sm" />}
                onClick={closures.retry}
              >
                Retry
              </Button>
            }
          >
            {CLOSURE_MESSAGES.loadFailed}
          </Banner>
        ) : !data ? (
          <SkeletonList label="Loading closures" rows={3} />
        ) : (
          <>
            <p role="status" className="flex items-center gap-2 text-body-strong text-fg-primary">
              {data.blockedEdges.length + data.unavailableElevators.length === 0 ? (
                <CircleCheck aria-hidden="true" className="size-icon-md text-success" />
              ) : (
                <Ban aria-hidden="true" className="size-icon-md text-danger" />
              )}
              {closureSummary(data.blockedEdges.length, data.unavailableElevators.length)}
            </p>

            {data.blockedEdges.length > 0 ? (
              <ul aria-label="Closed corridors" className="flex flex-col gap-2">
                {data.blockedEdges.map((item) => (
                  <li
                    key={item.edge.id}
                    className="flex flex-wrap items-center gap-3 rounded-md border border-line-subtle bg-surface-card p-3"
                  >
                    <StatusChip status="blocked" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body text-fg-primary">{name(item.edge)}</span>
                      <span className="text-caption text-fg-secondary">
                        {item.reason ? `${item.reason} · ` : ""}since{" "}
                        {formatDateTime(item.blockedAt)}
                        {item.blockedBy ? ` by ${item.blockedBy.name}` : ""}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      leadingIcon={<LockOpen className="size-icon-sm" />}
                      loading={busyEdgeId === item.edge.id}
                      aria-label={`Unblock ${name(item.edge)}`}
                      onClick={() => void reopen(item.edge)}
                    >
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}

            {data.unavailableElevators.length > 0 ? (
              <ul aria-label="Unavailable elevators" className="flex flex-col gap-2">
                {data.unavailableElevators.map((edge) => (
                  <li
                    key={edge.id}
                    className="flex flex-wrap items-center gap-3 rounded-md border border-line-subtle bg-surface-card p-3"
                  >
                    <StatusChip status="unavailable" />
                    <span className="min-w-0 flex-1 text-body text-fg-primary">{name(edge)}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyEdgeId === edge.id}
                      aria-label={`Mark ${name(edge)} available`}
                      onClick={() => void makeAvailable(edge)}
                    >
                      Mark available
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="closure-history" className="flex flex-col gap-4">
        <h2 id="closure-history" className="text-h2 text-fg-primary">
          History
        </h2>
        {history.status === "error" && !history.data ? (
          <Banner
            tone="danger"
            action={
              <Button size="sm" variant="secondary" onClick={history.retry}>
                Retry
              </Button>
            }
          >
            Couldn&apos;t load the closure history.
          </Banner>
        ) : (
          <DataTable
            label="Closure history"
            dense
            rows={history.data?.items ?? null}
            isLoading={history.status === "loading"}
            getRowId={(row) => row.id}
            empty={{ icon: History, title: "No closures recorded yet." }}
            columns={[
              {
                key: "edge",
                header: "Corridor",
                cell: (row) => row.edgeLabel ?? `Edge ${row.edgeId}`,
              },
              { key: "reason", header: "Reason", cell: (row) => row.reason ?? "—" },
              {
                key: "closed",
                header: "Closed",
                cell: (row) =>
                  `${formatDateTime(row.createdAt)}${row.createdBy ? ` · ${row.createdBy.name}` : ""}`,
              },
              {
                key: "reopened",
                header: "Reopened",
                cell: (row) =>
                  row.resolvedAt
                    ? `${formatDateTime(row.resolvedAt)}${row.resolvedBy ? ` · ${row.resolvedBy.name}` : ""}`
                    : "Still closed",
              },
            ]}
          />
        )}
      </section>

      <Dialog open={pending !== null} onOpenChange={(open) => (open ? undefined : closeDialog())}>
        <DialogContent
          title={pending?.kind === "elevator" ? "Mark an elevator unavailable" : "Block a corridor"}
          description={
            chosen
              ? `${pending?.kind === "elevator" ? "Mark" : "Block"} ${name(chosen)}? Active routes that use it will be recalculated.`
              : "Active routes that use it will be recalculated."
          }
          size="form"
          preventClose={submitting}
          actions={
            <>
              <Button variant="secondary" disabled={submitting} onClick={closeDialog}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={submitting}
                disabled={chosen === null}
                onClick={() => void confirmPending()}
              >
                {pending?.kind === "elevator" ? "Mark unavailable" : "Block corridor"}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <EntityCombobox
              id="closure-edge"
              label={pending?.kind === "elevator" ? "Elevator" : "Corridor"}
              options={options}
              value={choice}
              onChange={setChoice}
              placeholder="Search by name or node code"
            />
            {pending?.kind === "block" ? (
              <FormField
                id="closure-reason"
                label="Reason"
                optional
                hint="Shown to admins in the closures list and history."
                helperText={`${reason.length} / ${BLOCK_REASON_MAX_LENGTH}`}
              >
                {(control) => (
                  <textarea
                    {...control}
                    rows={2}
                    maxLength={BLOCK_REASON_MAX_LENGTH}
                    placeholder="e.g. Floor cleaning until 3 pm"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="rounded-md border border-line-strong bg-surface-card px-3 py-2 text-body text-fg-primary placeholder:text-fg-muted"
                  />
                )}
              </FormField>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
