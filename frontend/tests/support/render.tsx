import type { ReactElement, ReactNode } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { ToastProvider } from "@/components/feedback/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import type { User } from "@/lib/api/types";
import { CurrentUserProvider, type CurrentUserState } from "@/lib/auth/CurrentUserContext";

export const TEST_USER: User = {
  id: 1,
  name: "Test User",
  email: "user@example.test",
  role: "USER",
};
export const TEST_ADMIN: User = {
  id: 2,
  name: "Test Admin",
  email: "admin@example.test",
  role: "ADMIN",
};

interface Options {
  /** Omit to let the provider call `/api/auth/me` (mock fetch first). */
  readonly user?: CurrentUserState;
}

export function renderWithProviders(ui: ReactElement, options: Options = {}): RenderResult {
  function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <TooltipProvider>
        <ToastProvider>
          <CurrentUserProvider {...(options.user ? { initialState: options.user } : {})}>
            {children}
          </CurrentUserProvider>
        </ToastProvider>
      </TooltipProvider>
    );
  }
  return render(ui, { wrapper: Wrapper });
}

export const guest: CurrentUserState = { status: "guest" };
export const signedIn = (user: User): CurrentUserState => ({ status: "authenticated", user });
