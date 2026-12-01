"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, RotateCw, Search, Trash2, type LucideIcon } from "lucide-react";
import { Banner } from "@/components/feedback/Banner";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { deleteAdmin, type AdminEntity, type AdminResource } from "@/lib/api/admin";
import type { ApiError } from "@/lib/api/errors";
import { DataTable, type DataTableColumn } from "./DataTable";
import { DeleteDialog } from "./DeleteDialog";
import { EntityDrawer } from "./EntityDrawer";
import { saveEntity, type AdminContext, type AdminEntityDefinition } from "./entityDefinitions";

interface EntityTabProps<R extends AdminResource> {
  readonly definition: AdminEntityDefinition<R>;
  readonly context: AdminContext;
  /** Plural heading, e.g. "Floors". */
  readonly title: string;
  readonly rows: readonly AdminEntity<R>[] | null;
  readonly isLoading: boolean;
  readonly error: ApiError | null;
  readonly onRetry: () => void;
  /** Called after any successful write so the page re-fetches (and maps refresh). */
  readonly onChanged: () => void;
  readonly columns: readonly DataTableColumn<AdminEntity<R>>[];
  /** Text the toolbar search matches against. */
  readonly searchText: (row: AdminEntity<R>) => string;
  /** Extra toolbar controls, e.g. a floor filter. */
  readonly filters?: ReactNode;
  /** Applied after search, e.g. the floor filter. */
  readonly filterRow?: (row: AdminEntity<R>) => boolean;
  readonly empty: {
    readonly icon: LucideIcon;
    readonly title: string;
    readonly description?: string;
  };
  readonly selectedId?: number | null;
  readonly onSelect?: (row: AdminEntity<R>) => void;
  /** "Add a floor first" — disables Add with a reason (DESIGN.md §6.1). */
  readonly addDisabledReason?: string | null;
  readonly deleteConsequence?: (row: AdminEntity<R>) => string;
  /** Nodes: allow deleting together with their edges (API.md G4). */
  readonly allowDeleteWithEdges?: boolean;
}

type DrawerState<R extends AdminResource> =
  | { readonly mode: "closed" }
  | { readonly mode: "create"; readonly key: number }
  | { readonly mode: "edit"; readonly key: number; readonly entity: AdminEntity<R> };

/**
 * One Admin entity tab (IMPLEMENTATION_PLAN T15.3–T15.5): toolbar (search, filters, primary
 * "Add"), the data table with Edit/Delete row actions, the edit drawer and the delete dialog.
 */
export function EntityTab<R extends AdminResource>({
  definition,
  context,
  title,
  rows,
  isLoading,
  error,
  onRetry,
  onChanged,
  columns,
  searchText,
  filters,
  filterRow,
  empty,
  selectedId = null,
  onSelect,
  addDisabledReason = null,
  deleteConsequence,
  allowDeleteWithEdges = false,
}: EntityTabProps<R>) {
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<DrawerState<R>>({ mode: "closed" });
  const [toDelete, setToDelete] = useState<AdminEntity<R> | null>(null);
  const singular = definition.singular;

  const visible = useMemo(() => {
    if (!rows) return null;
    const needle = query.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (!needle || searchText(row).toLowerCase().includes(needle)) &&
        (!filterRow || filterRow(row)),
    );
  }, [rows, query, searchText, filterRow]);

  const editing = drawer.mode === "edit" ? drawer.entity : null;
  const filtered = rows !== null && rows.length > 0 && visible?.length === 0;

  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 md:max-w-panel">
          <span className="text-small font-medium text-fg-primary">
            Search {title.toLowerCase()}
          </span>
          <span className="flex h-control items-center gap-2 rounded-md border border-line-strong bg-surface-card px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
            <Search aria-hidden="true" className="size-icon-sm text-fg-secondary" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-body text-fg-primary outline-none"
            />
          </span>
        </label>
        {filters}
        <div className="ml-auto flex flex-col items-end gap-1">
          <Button
            variant="primary"
            leadingIcon={<Plus className="size-icon-sm" />}
            disabled={addDisabledReason !== null}
            aria-describedby={addDisabledReason ? `${definition.resource}-add-hint` : undefined}
            onClick={() => setDrawer({ mode: "create", key: Date.now() })}
          >
            Add {singular}
          </Button>
          {addDisabledReason ? (
            <span id={`${definition.resource}-add-hint`} className="text-caption text-fg-secondary">
              {addDisabledReason}
            </span>
          ) : null}
        </div>
      </div>

      {error && rows === null ? (
        <Banner
          tone="danger"
          live="alert"
          action={
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={<RotateCw className="size-icon-sm" />}
              onClick={onRetry}
            >
              Retry
            </Button>
          }
        >
          {error.isServerUnreachable ? error.message : `Couldn't load ${title.toLowerCase()}.`}
        </Banner>
      ) : (
        <DataTable
          label={title}
          columns={columns}
          rows={visible}
          getRowId={(row) => row.id}
          isLoading={isLoading}
          selectedRowId={selectedId}
          {...(onSelect ? { onRowSelect: onSelect } : {})}
          initialSort={{ key: columns[0]?.key ?? "", direction: "ascending" }}
          empty={
            filtered
              ? {
                  icon: Search,
                  title: `No ${title.toLowerCase()} match your search.`,
                  action: (
                    <Button variant="secondary" onClick={() => setQuery("")}>
                      Clear search
                    </Button>
                  ),
                }
              : {
                  icon: empty.icon,
                  title: empty.title,
                  ...(empty.description ? { description: empty.description } : {}),
                  action: addDisabledReason ? undefined : (
                    <Button
                      variant="primary"
                      onClick={() => setDrawer({ mode: "create", key: Date.now() })}
                    >
                      Add {singular}
                    </Button>
                  ),
                }
          }
          rowActions={(row) => (
            <>
              <IconButton
                size="sm"
                label={`Edit ${singular} ${definition.displayName(row, context)}`}
                icon={<Pencil className="size-icon-sm" />}
                onClick={() => setDrawer({ mode: "edit", key: Date.now(), entity: row })}
              />
              <IconButton
                size="sm"
                label={`Delete ${singular} ${definition.displayName(row, context)}`}
                variant="dangerGhost"
                icon={<Trash2 className="size-icon-sm" />}
                onClick={() => setToDelete(row)}
              />
            </>
          )}
        />
      )}

      {drawer.mode !== "closed" ? (
        <EntityDrawer
          key={drawer.key}
          open
          onClose={() => setDrawer({ mode: "closed" })}
          title={
            editing
              ? `Edit ${singular} ${definition.displayName(editing, context)}`
              : `Add ${singular}`
          }
          fields={definition.fields(context)}
          initialValues={definition.toValues(editing, context)}
          {...(definition.deriveValues ? { deriveValues: definition.deriveValues } : {})}
          {...(definition.serverFieldAliases
            ? { serverFieldAliases: definition.serverFieldAliases }
            : {})}
          submit={(values) => saveEntity(definition, editing, values, context)}
          saveLabel={`Save ${singular}`}
          savedMessage={`${singular.charAt(0).toUpperCase()}${singular.slice(1)} saved.`}
          onSaved={() => {
            setDrawer({ mode: "closed" });
            onChanged();
          }}
          onReload={() => {
            setDrawer({ mode: "closed" });
            onChanged();
          }}
        />
      ) : null}

      {toDelete ? (
        <DeleteDialog
          open
          onOpenChange={(open) => {
            if (!open) setToDelete(null);
          }}
          entityLabel={singular}
          itemName={definition.displayName(toDelete, context)}
          {...(deleteConsequence ? { consequence: deleteConsequence(toDelete) } : {})}
          onConfirm={() => deleteAdmin(definition.resource, toDelete.id)}
          {...(allowDeleteWithEdges
            ? {
                onConfirmWithDependents: () =>
                  deleteAdmin(definition.resource, toDelete.id, { deleteEdges: true }),
              }
            : {})}
          onDeleted={() => {
            setToDelete(null);
            onChanged();
          }}
        />
      ) : null}
    </section>
  );
}
