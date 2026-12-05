"use client";

import { useRef, useState, type FormEvent } from "react";
import { Banner } from "@/components/feedback/Banner";
import { useToast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { FormField, TextInput } from "@/components/ui/FormField";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SideDrawer } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { EntityCombobox } from "./EntityCombobox";
import {
  boolValue,
  mapServerField,
  resolveHint,
  stringValue,
  validateField,
  validateForm,
  type FieldConfig,
  type FieldErrors,
  type FormValues,
} from "./entityForm";

export const ADMIN_MESSAGES = {
  fixFields: "Check the highlighted fields.",
  versionConflict: "This item was changed by someone else. Reload and try again.",
  saveFailed: "Couldn't save. Your changes are still here — try again.",
  discardTitle: "Discard your changes?",
  discardBody: "You have unsaved changes in this form.",
} as const;

function withFieldError(errors: FieldErrors, name: string, message: string | null): FieldErrors {
  const next: Record<string, string> = { ...errors };
  if (message) next[name] = message;
  else delete next[name];
  return next;
}

interface EntityDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** "Add floor", "Edit floor 1 — Labs". */
  readonly title: string;
  readonly description?: string;
  readonly fields: readonly FieldConfig[];
  readonly initialValues: FormValues;
  /** Keeps dependent fields consistent, e.g. Stairs forces Accessible off. */
  readonly deriveValues?: (changed: string, values: FormValues) => FormValues;
  /** Builds the request and calls the API; rejects with `ApiError` on failure. */
  readonly submit: (values: FormValues) => Promise<unknown>;
  /** Verb label, e.g. "Save floor" (DESIGN.md §6.1). */
  readonly saveLabel: string;
  /** Toast after success, e.g. "Floor saved." */
  readonly savedMessage: string;
  readonly onSaved: () => void;
  /** VERSION_CONFLICT → the caller reloads the list (API.md §2.4). */
  readonly onReload: () => void;
  readonly serverFieldAliases?: Readonly<Record<string, string>>;
}

/**
 * Admin edit drawer (DESIGN.md §7.2, §10.4; IMPLEMENTATION_PLAN T15.6): field validation on
 * blur and submit, server field errors mapped onto fields, an error summary that links to each
 * field, `VERSION_CONFLICT` handling, and a guard against losing unsaved changes. User input is
 * never cleared on failure. Render with a `key` per entity so each opening starts fresh.
 */
export function EntityDrawer({
  open,
  onClose,
  title,
  description,
  fields,
  initialValues,
  deriveValues,
  submit,
  saveLabel,
  savedMessage,
  onSaved,
  onReload,
  serverFieldAliases = {},
}: EntityDrawerProps) {
  const { showToast } = useToast();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [conflict, setConflict] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(initialValues);
  const fieldId = (name: string) => `admin-field-${name}`;

  function requestClose() {
    if (saving) return;
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function change(name: string, value: string | boolean) {
    let next: FormValues = { ...values, [name]: value };
    if (deriveValues) next = deriveValues(name, next);
    setValues(next);
    const field = fields.find((candidate) => candidate.name === name);
    if (field && errors[name]) {
      const message = validateField(field, next);
      setErrors((current) => withFieldError(current, name, message));
    }
  }

  function blur(field: FieldConfig) {
    const message = validateField(field, values);
    setErrors((current) => withFieldError(current, field.name, message));
  }

  function showSummary(message: string) {
    setFormError(message);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validateForm(fields, values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      showSummary(ADMIN_MESSAGES.fixFields);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await submit(values);
      showToast({ tone: "success", message: savedMessage });
      onSaved();
    } catch (error) {
      if (!isApiError(error)) {
        showSummary(ADMIN_MESSAGES.saveFailed);
      } else if (error.code === "VERSION_CONFLICT") {
        setConflict(true);
      } else if (error.fieldErrors.length > 0) {
        const known = new Set(fields.map((field) => field.name));
        const mapped: Record<string, string> = {};
        const unmatched: string[] = [];
        for (const fieldError of error.fieldErrors) {
          const name = mapServerField(fieldError.field, serverFieldAliases);
          if (known.has(name)) mapped[name] = fieldError.message;
          else unmatched.push(fieldError.message);
        }
        setErrors(mapped);
        showSummary(unmatched.length > 0 ? unmatched.join(" ") : error.message);
      } else if (error.status >= 400 && error.status < 500) {
        // 4xx `detail` is written for users (API.md §4.1), e.g. DUPLICATE or GRAPH_RULE_VIOLATION.
        // PRD §10.6 "Save failed": a toast with the reason, and the form keeps the input.
        showSummary(error.message);
        showToast({ tone: "danger", message: error.message });
      } else {
        showSummary(ADMIN_MESSAGES.saveFailed);
        showToast({ tone: "danger", message: ADMIN_MESSAGES.saveFailed });
      }
    } finally {
      setSaving(false);
    }
  }

  const errored = fields.filter((field) => errors[field.name]);

  return (
    <>
      <SideDrawer
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
        title={title}
        {...(description ? { description } : {})}
        preventClose={saving}
        footer={
          <>
            <Button variant="secondary" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="admin-entity-form" loading={saving}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {formError ? (
            <div ref={summaryRef} tabIndex={-1} className="outline-none">
              <Banner tone="danger" live="alert">
                <p>{formError}</p>
                {errored.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5">
                    {errored.map((field) => (
                      <li key={field.name}>
                        <a
                          href={`#${fieldId(field.name)}`}
                          className="underline underline-offset-2"
                        >
                          {field.label}: {errors[field.name]}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Banner>
            </div>
          ) : null}
          <form id="admin-entity-form" noValidate onSubmit={handleSubmit}>
            <fieldset disabled={saving} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <legend className="sr-only">{title}</legend>
              {fields.map((field) => (
                <div
                  key={field.name}
                  className={cn(field.half ? "lg:col-span-1" : "lg:col-span-2")}
                >
                  <FieldInput
                    field={field}
                    id={fieldId(field.name)}
                    values={values}
                    error={errors[field.name] ?? null}
                    onChange={change}
                    onBlur={() => blur(field)}
                  />
                </div>
              ))}
            </fieldset>
          </form>
        </div>
      </SideDrawer>

      <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <DialogContent
          title={ADMIN_MESSAGES.discardTitle}
          description={ADMIN_MESSAGES.discardBody}
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose();
                }}
              >
                Discard changes
              </Button>
            </>
          }
        />
      </Dialog>

      <Dialog open={conflict} onOpenChange={setConflict}>
        <DialogContent
          title="Someone else changed this"
          description={ADMIN_MESSAGES.versionConflict}
          actions={
            <>
              <Button variant="secondary" onClick={() => setConflict(false)}>
                Keep my changes open
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setConflict(false);
                  onReload();
                }}
              >
                Reload
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}

interface FieldInputProps {
  readonly field: FieldConfig;
  readonly id: string;
  readonly values: FormValues;
  readonly error: string | null;
  readonly onChange: (name: string, value: string | boolean) => void;
  readonly onBlur: () => void;
}

function FieldInput({ field, id, values, error, onChange, onBlur }: FieldInputProps) {
  const hint = resolveHint(field, values);
  const disabledReason = field.disabledReason?.(values) ?? null;
  const disabled = disabledReason !== null;

  if (field.kind === "switch") {
    return (
      <Switch
        label={field.label}
        checked={boolValue(values, field.name)}
        disabled={disabled}
        {...(disabledReason || hint ? { helperText: disabledReason ?? hint ?? "" } : {})}
        onCheckedChange={(checked) => onChange(field.name, checked)}
      />
    );
  }

  if (field.kind === "reference") {
    const options = typeof field.options === "function" ? field.options(values) : field.options;
    const raw = stringValue(values, field.name);
    return (
      <EntityCombobox
        id={id}
        label={field.label}
        options={options}
        value={raw ? Number(raw) : null}
        onChange={(next) => onChange(field.name, next === null ? "" : String(next))}
        error={error}
        hint={disabledReason ?? hint}
        disabled={disabled}
        optional={field.optional ?? false}
        {...(field.placeholder ? { placeholder: field.placeholder } : {})}
      />
    );
  }

  if (field.kind === "segmented") {
    return (
      <div className="flex flex-col gap-1">
        <span id={`${id}-label`} className="text-small font-medium text-fg-primary">
          {field.label}
        </span>
        <SegmentedControl
          label={field.label}
          options={field.options}
          value={stringValue(values, field.name)}
          onValueChange={(value) => onChange(field.name, value)}
          disabled={disabled}
          fullWidth
        />
        {error ? <span className="text-caption text-danger">{error}</span> : null}
        {!error && (disabledReason ?? hint) ? (
          <span className="text-caption text-fg-secondary">{disabledReason ?? hint}</span>
        ) : null}
      </div>
    );
  }

  return (
    <FormField
      id={id}
      label={field.label}
      optional={field.optional ?? false}
      error={error}
      {...(hint ? { hint } : {})}
      {...(disabledReason ? { helperText: disabledReason } : {})}
    >
      {(control) => {
        if (field.kind === "select") {
          return (
            <select
              {...control}
              value={stringValue(values, field.name)}
              disabled={disabled}
              onChange={(event) => onChange(field.name, event.target.value)}
              onBlur={onBlur}
              className={cn(
                "h-control rounded-md border bg-surface-card px-3 text-body text-fg-primary",
                error ? "border-danger" : "border-line-strong",
              )}
            >
              <option value="">Choose…</option>
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          );
        }
        if (field.kind === "textarea") {
          return (
            <textarea
              {...control}
              rows={3}
              maxLength={field.maxLength}
              value={stringValue(values, field.name)}
              disabled={disabled}
              placeholder={field.placeholder}
              onChange={(event) => onChange(field.name, event.target.value)}
              onBlur={onBlur}
              className={cn(
                "rounded-md border bg-surface-card px-3 py-2 text-body text-fg-primary placeholder:text-fg-muted",
                error ? "border-danger" : "border-line-strong",
              )}
            />
          );
        }
        const isNumber = field.kind === "number";
        if (field.kind !== "text" && field.kind !== "number") return null;
        return (
          <TextInput
            {...control}
            inputMode={isNumber ? "decimal" : undefined}
            maxLength={field.kind === "text" ? field.maxLength : undefined}
            value={stringValue(values, field.name)}
            disabled={disabled}
            placeholder={field.placeholder}
            {...(isNumber && field.suffix ? { suffix: field.suffix } : {})}
            onChange={(event) =>
              onChange(
                field.name,
                field.kind === "text" && field.uppercase
                  ? event.target.value.toUpperCase()
                  : event.target.value,
              )
            }
            onBlur={onBlur}
          />
        );
      }}
    </FormField>
  );
}
