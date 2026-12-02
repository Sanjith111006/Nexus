import type { EntityOption } from "./EntityCombobox";

/**
 * Config-driven admin forms (DESIGN.md §7.2). Each entity describes its fields once; the drawer
 * renders, validates and submits them the same way. Client checks only speed up feedback — the
 * backend validates everything again (AGENTS.md §9).
 */

/** Field values as typed: text and numbers as strings, switches as booleans. */
export type FormValues = Readonly<Record<string, string | boolean>>;
export type FieldErrors = Readonly<Record<string, string>>;

interface FieldBase {
  readonly name: string;
  readonly label: string;
  readonly optional?: boolean;
  /** Hint above the input; may depend on other values ("Minimum 12.4 m"). */
  readonly hint?: string | ((values: FormValues) => string | null);
  /** When it returns a reason, the field is disabled and the reason is shown as helper text. */
  readonly disabledReason?: (values: FormValues) => string | null;
  /** Short paired fields share a row on `bp.lg` (DESIGN.md §7.2). */
  readonly half?: boolean;
}

export interface TextField extends FieldBase {
  readonly kind: "text" | "textarea";
  readonly maxLength: number;
  readonly placeholder?: string;
  readonly pattern?: { readonly regex: RegExp; readonly message: string };
  /** Upper-case as typed (codes, short labels). */
  readonly uppercase?: boolean;
}

export interface NumberField extends FieldBase {
  readonly kind: "number";
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;
  /** Most decimals allowed (API.md §4.4: two). */
  readonly decimals?: number;
  /** Unit inside the input, e.g. "m". */
  readonly suffix?: string;
  readonly placeholder?: string;
  /** Extra check that needs other values (e.g. straight-line minimum). */
  readonly validate?: (value: number, values: FormValues) => string | null;
}

export interface ChoiceField extends FieldBase {
  /** `segmented` for ≤ 4 options, `select` for more (DESIGN.md §7.2). */
  readonly kind: "select" | "segmented";
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

export interface SwitchField extends FieldBase {
  readonly kind: "switch";
}

export interface ReferenceField extends FieldBase {
  readonly kind: "reference";
  readonly options: readonly EntityOption[] | ((values: FormValues) => readonly EntityOption[]);
  readonly placeholder?: string;
}

export type FieldConfig = TextField | NumberField | ChoiceField | SwitchField | ReferenceField;

export function resolveHint(field: FieldConfig, values: FormValues): string | null {
  return typeof field.hint === "function" ? field.hint(values) : (field.hint ?? null);
}

export function stringValue(values: FormValues, name: string): string {
  const value = values[name];
  return typeof value === "string" ? value : "";
}

export function boolValue(values: FormValues, name: string): boolean {
  return values[name] === true;
}

/** Parses a typed number; `null` when blank or not a number. */
export function parseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function optionalText(values: FormValues, name: string): string | null {
  const text = stringValue(values, name).trim();
  return text.length > 0 ? text : null;
}

export function requiredNumber(values: FormValues, name: string): number {
  return parseNumber(stringValue(values, name)) ?? 0;
}

function decimalsOf(raw: string): number {
  const [, fraction = ""] = raw.trim().split(".");
  return fraction.length;
}

export function validateField(field: FieldConfig, values: FormValues): string | null {
  if (field.disabledReason?.(values)) return null;
  switch (field.kind) {
    case "switch":
      return null;
    case "text":
    case "textarea": {
      const text = stringValue(values, field.name).trim();
      if (text.length === 0) return field.optional ? null : `Enter ${field.label.toLowerCase()}.`;
      if (text.length > field.maxLength) return `Use ${field.maxLength} characters or fewer.`;
      if (field.pattern && !field.pattern.regex.test(text)) return field.pattern.message;
      return null;
    }
    case "number": {
      const raw = stringValue(values, field.name);
      if (raw.trim().length === 0)
        return field.optional ? null : `Enter ${field.label.toLowerCase()}.`;
      const value = parseNumber(raw);
      if (value === null) return "Enter a number.";
      if (field.integer && !Number.isInteger(value)) return "Enter a whole number.";
      if (field.decimals !== undefined && decimalsOf(raw) > field.decimals) {
        return `Use at most ${field.decimals} decimal places.`;
      }
      if (field.min !== undefined && value < field.min) return `Must be at least ${field.min}.`;
      if (field.max !== undefined && value > field.max) return `Must be at most ${field.max}.`;
      return field.validate?.(value, values) ?? null;
    }
    case "select":
    case "segmented":
    case "reference": {
      const raw = stringValue(values, field.name);
      if (raw.length === 0) return field.optional ? null : `Choose ${field.label.toLowerCase()}.`;
      return null;
    }
  }
}

export function validateForm(fields: readonly FieldConfig[], values: FormValues): FieldErrors {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const message = validateField(field, values);
    if (message) errors[field.name] = message;
  }
  return errors;
}

/**
 * Server `errors[].field` paths use API names (`rect.x`, `targetNodeId`); forms may name fields
 * differently. Unknown server fields fall back to the general banner.
 */
export function mapServerField(field: string, aliases: Readonly<Record<string, string>>): string {
  return aliases[field] ?? field;
}
