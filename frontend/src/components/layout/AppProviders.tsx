"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@/components/feedback/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { CurrentUserProvider } from "@/lib/auth/CurrentUserContext";

/** Client-side providers shared by every page (ARCHITECTURE.md §4.2). */
export function AppProviders({ children }: { readonly children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={400}>
      <ToastProvider>
        <CurrentUserProvider>{children}</CurrentUserProvider>
      </ToastProvider>
    </TooltipProvider>
  );
}
