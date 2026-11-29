import { clsx, type ClassValue } from "clsx";

/**
 * Joins class names. Deliberately not `tailwind-merge`: it does not know the custom token
 * names (e.g. `text-body` is a size, `text-fg-primary` a colour) and would drop one of them.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
