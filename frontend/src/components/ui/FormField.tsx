"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Form field anatomy (DESIGN.md §7.2): label → optional hint → input → error or helper text.
 * Labels are always visible; placeholders are examples only.
 */

export interface FieldControlProps {
  readonly id: string;
  readonly "aria-invalid": boolean | undefined;
  readonly "aria-describedby": string | undefined;
}

interface FormFieldProps {
  readonly label: string;
  readonly hint?: string;
  readonly helperText?: string;
  readonly error?: string | null;
  /** Marks the minority case (DESIGN.md §7.2): pass when most fields in the form are required. */
  readonly optional?: boolean;
  /** Use a fixed id when an error summary needs to link to the field. */
  readonly id?: string;
  readonly className?: string;
  readonly children: (control: FieldControlProps) => ReactNode;
}

export function FormField({
  label,
  hint,
  helperText,
  error,
  optional = false,
  id,
  className,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const messageId = `${controlId}-message`;
  const hasError = typeof error === "string" && error.length > 0;
  const describedBy =
    [hint ? hintId : null, hasError || helperText ? messageId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={controlId} className="text-small font-medium text-fg-primary">
        {label}
        {optional ? <span className="font-normal text-fg-secondary"> (optional)</span> : null}
      </label>
      {hint ? (
        <span id={hintId} className="text-caption text-fg-secondary">
          {hint}
        </span>
      ) : null}
      {children({
        id: controlId,
        "aria-invalid": hasError || undefined,
        "aria-describedby": describedBy,
      })}
      {hasError ? (
        <span id={messageId} className="flex items-center gap-1 text-caption text-danger">
          <CircleAlert aria-hidden="true" className="size-icon-sm shrink-0" />
          {error}
        </span>
      ) : helperText ? (
        <span id={messageId} className="text-caption text-fg-secondary">
          {helperText}
        </span>
      ) : null}
    </div>
  );
}

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Unit shown inside the input, e.g. "m" (DESIGN.md §7.2). */
  readonly suffix?: string;
  readonly ref?: Ref<HTMLInputElement>;
}

export function TextInput({ suffix, className, ref, ...rest }: TextInputProps) {
  const invalid = rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  return (
    <div
      className={cn(
        "flex h-control items-center rounded-md border bg-surface-card",
        "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
        invalid ? "border-danger" : "border-line-strong",
        rest.disabled && "opacity-60",
        className,
      )}
    >
      <input
        ref={ref}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-body text-fg-primary outline-none placeholder:text-fg-muted disabled:cursor-not-allowed"
        {...rest}
      />
      {suffix ? (
        <span aria-hidden="true" className="pr-3 font-mono text-data-sm text-fg-secondary">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
