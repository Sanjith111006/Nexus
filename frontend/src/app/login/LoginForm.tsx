"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Banner } from "@/components/feedback/Banner";
import { Button } from "@/components/ui/Button";
import { FormField, TextInput } from "@/components/ui/FormField";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/feedback/Toast";
import { isApiError } from "@/lib/api/errors";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";
import { safeNextPath } from "@/lib/auth/nextPath";
import {
  fieldsFor,
  validateAuthField,
  validateAuthForm,
  type AuthField,
  type AuthFieldErrors,
  type AuthFormValues,
  type AuthMode,
} from "@/lib/auth/validation";

/** PRD §10.7 messages. */
export const LOGIN_MESSAGES = {
  invalidCredentials: "Email or password is incorrect.",
  emailTaken: "An account with this email already exists.",
  rateLimited: "Too many attempts. Try again in a few minutes.",
  sessionExpired: "Your session expired. Please log in again.",
  fixFields: "Check the highlighted fields.",
  generic: "We couldn't sign you in right now. Try again.",
} as const;

const MODE_OPTIONS = [
  { value: "login", label: "Log in" },
  { value: "register", label: "Register" },
] as const;

const FIELD_LABEL: Record<AuthField, string> = {
  name: "Name",
  email: "Email",
  password: "Password",
  confirmPassword: "Confirm password",
};

const EMPTY_VALUES: AuthFormValues = { name: "", email: "", password: "", confirmPassword: "" };
const ERROR_SUMMARY_ID = "login-error-summary";

function isAuthField(value: string): value is AuthField {
  return value in FIELD_LABEL;
}

function fieldId(field: AuthField): string {
  return `login-${field}`;
}

/** Log in / Register on one page (PRD §6.5, DESIGN.md §12.5). */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, login, register } = useCurrentUser();
  const { showToast } = useToast();

  const mode: AuthMode = searchParams.get("mode") === "register" ? "register" : "login";
  const nextPath = safeNextPath(searchParams.get("next"));
  const sessionExpired = searchParams.get("reason") === "expired";

  const [values, setValues] = useState<AuthFormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  function changeMode(next: AuthMode) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "register") {
      params.set("mode", "register");
    } else {
      params.delete("mode");
    }
    params.delete("reason");
    setErrors({});
    setFormError(null);
    router.replace(`/login?${params.toString()}`);
  }

  function update(field: AuthField, value: string) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    // DESIGN.md §7.2: an errored field re-validates as the user types so the error clears promptly.
    if (errors[field]) {
      setErrors((current) => ({
        ...current,
        [field]: validateAuthField(field, nextValues, mode) ?? undefined,
      }));
    }
  }

  function blur(field: AuthField) {
    const message = validateAuthField(field, values, mode);
    setErrors((current) => ({ ...current, [field]: message ?? undefined }));
  }

  function showFormError(message: string) {
    setFormError(message);
    // Move focus to the summary after it renders (DESIGN.md §7.2).
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validateAuthForm(values, mode);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      showFormError(LOGIN_MESSAGES.fixFields);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const email = values.email.trim();
      if (mode === "login") {
        await login({ email, password: values.password });
      } else {
        await register({ name: values.name.trim(), email, password: values.password });
        showToast({ tone: "success", message: "Your account is ready." });
      }
      router.replace(nextPath);
    } catch (error) {
      handleSubmitError(error);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmitError(error: unknown) {
    if (!isApiError(error)) {
      showFormError(LOGIN_MESSAGES.generic);
      return;
    }
    switch (error.code) {
      case "INVALID_CREDENTIALS":
        showFormError(LOGIN_MESSAGES.invalidCredentials);
        return;
      case "EMAIL_TAKEN":
        setErrors((current) => ({ ...current, email: LOGIN_MESSAGES.emailTaken }));
        showFormError(LOGIN_MESSAGES.emailTaken);
        return;
      case "RATE_LIMITED":
        showFormError(LOGIN_MESSAGES.rateLimited);
        return;
      case "VALIDATION_FAILED": {
        const serverErrors: AuthFieldErrors = {};
        for (const fieldError of error.fieldErrors) {
          if (isAuthField(fieldError.field)) {
            serverErrors[fieldError.field] = fieldError.message;
          }
        }
        setErrors((current) => ({ ...current, ...serverErrors }));
        showFormError(LOGIN_MESSAGES.fixFields);
        return;
      }
      default:
        showFormError(
          error.isServerUnreachable || error.status < 500 ? error.message : LOGIN_MESSAGES.generic,
        );
    }
  }

  if (state.status === "authenticated") {
    return (
      <div className="flex flex-col gap-4">
        <Banner tone="success">You&apos;re logged in as {state.user.name}.</Banner>
        <Button asChild variant="primary" fullWidth>
          <Link href={nextPath}>Continue</Link>
        </Button>
      </div>
    );
  }

  const fields = fieldsFor(mode);
  const erroredFields = fields.filter((field) => errors[field]);

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        label="Account"
        options={MODE_OPTIONS}
        value={mode}
        onValueChange={changeMode}
        fullWidth
        disabled={submitting}
      />

      {sessionExpired && !formError ? (
        <Banner tone="info">{LOGIN_MESSAGES.sessionExpired}</Banner>
      ) : null}

      {formError ? (
        <div ref={summaryRef} id={ERROR_SUMMARY_ID} tabIndex={-1} className="outline-none">
          <Banner tone="danger" live="alert">
            <p>{formError}</p>
            {erroredFields.length > 0 ? (
              <ul className="mt-1 list-disc pl-5">
                {erroredFields.map((field) => (
                  <li key={field}>
                    <a href={`#${fieldId(field)}`} className="underline underline-offset-2">
                      {FIELD_LABEL[field]}: {errors[field]}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </Banner>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={handleSubmit}
        aria-describedby={formError ? ERROR_SUMMARY_ID : undefined}
      >
        <fieldset disabled={submitting} className="flex flex-col gap-4">
          <legend className="sr-only">{mode === "login" ? "Log in" : "Create an account"}</legend>
          {mode === "register" ? (
            <FormField id={fieldId("name")} label={FIELD_LABEL.name} error={errors.name ?? null}>
              {(control) => (
                <TextInput
                  {...control}
                  name="name"
                  autoComplete="name"
                  value={values.name}
                  onChange={(event) => update("name", event.target.value)}
                  onBlur={() => blur("name")}
                />
              )}
            </FormField>
          ) : null}
          <FormField id={fieldId("email")} label={FIELD_LABEL.email} error={errors.email ?? null}>
            {(control) => (
              <TextInput
                {...control}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="e.g. name@example.com"
                value={values.email}
                onChange={(event) => update("email", event.target.value)}
                onBlur={() => blur("email")}
              />
            )}
          </FormField>
          <FormField
            id={fieldId("password")}
            label={FIELD_LABEL.password}
            error={errors.password ?? null}
            {...(mode === "register" ? { helperText: "At least 8 characters." } : {})}
          >
            {(control) => (
              <TextInput
                {...control}
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={values.password}
                onChange={(event) => update("password", event.target.value)}
                onBlur={() => blur("password")}
              />
            )}
          </FormField>
          {mode === "register" ? (
            <FormField
              id={fieldId("confirmPassword")}
              label={FIELD_LABEL.confirmPassword}
              error={errors.confirmPassword ?? null}
            >
              {(control) => (
                <TextInput
                  {...control}
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(event) => update("confirmPassword", event.target.value)}
                  onBlur={() => blur("confirmPassword")}
                />
              )}
            </FormField>
          ) : null}
          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            {mode === "login" ? "Log in" : "Create account"}
          </Button>
        </fieldset>
      </form>
    </div>
  );
}
