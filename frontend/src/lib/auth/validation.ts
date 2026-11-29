/**
 * Client-side checks for the login/register form (API.md §4.4, PRD §10.7). These only give
 * faster feedback; the backend validates everything again (AGENTS.md §9).
 */

export const NAME_MAX_LENGTH = 100;
export const EMAIL_MIN_LENGTH = 3;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthField = "name" | "email" | "password" | "confirmPassword";

export interface AuthFormValues {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword: string;
}

export type AuthMode = "login" | "register";

export type AuthFieldErrors = Partial<Record<AuthField, string>>;

export function validateAuthField(
  field: AuthField,
  values: AuthFormValues,
  mode: AuthMode,
): string | null {
  switch (field) {
    case "name": {
      if (mode === "login") return null;
      const name = values.name.trim();
      if (name.length === 0) return "Enter your name.";
      if (name.length > NAME_MAX_LENGTH) return `Use ${NAME_MAX_LENGTH} characters or fewer.`;
      return null;
    }
    case "email": {
      const email = values.email.trim();
      if (email.length === 0) return "Enter your email address.";
      if (
        email.length < EMAIL_MIN_LENGTH ||
        email.length > EMAIL_MAX_LENGTH ||
        !EMAIL_PATTERN.test(email)
      ) {
        return "Enter an email address like name@example.com.";
      }
      return null;
    }
    case "password": {
      if (values.password.length === 0) return "Enter your password.";
      if (mode === "login") return null;
      if (values.password.length < PASSWORD_MIN_LENGTH)
        return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
      if (values.password.length > PASSWORD_MAX_LENGTH)
        return `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
      return null;
    }
    case "confirmPassword": {
      if (mode === "login") return null;
      if (values.confirmPassword.length === 0) return "Enter your password again.";
      if (values.confirmPassword !== values.password) return "The passwords don't match.";
      return null;
    }
  }
}

export function fieldsFor(mode: AuthMode): readonly AuthField[] {
  return mode === "login"
    ? ["email", "password"]
    : ["name", "email", "password", "confirmPassword"];
}

export function validateAuthForm(values: AuthFormValues, mode: AuthMode): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  for (const field of fieldsFor(mode)) {
    const message = validateAuthField(field, values, mode);
    if (message) {
      errors[field] = message;
    }
  }
  return errors;
}
