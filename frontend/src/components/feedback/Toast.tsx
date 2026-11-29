"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { Toast as RadixToast } from "radix-ui";
import { cn } from "@/lib/cn";
import { TONE_ICON, type FeedbackTone } from "./Banner";

/**
 * Toasts (DESIGN.md §6.17): bottom-centre on phones, bottom-right on desktop, at most two
 * visible with the newest on top. Success/info dismiss after 5 s; warning/danger stay until
 * dismissed. Timers pause on hover/focus (Radix). Errors are announced assertively.
 */

export const TOAST_AUTO_DISMISS_MS = 5_000;
export const MAX_VISIBLE_TOASTS = 2;

export interface ToastAction {
  readonly label: string;
  readonly onSelect: () => void;
}

export interface ToastOptions {
  readonly tone: FeedbackTone;
  readonly message: string;
  readonly action?: ToastAction;
}

interface ToastEntry extends ToastOptions {
  readonly id: number;
}

interface ToastContextValue {
  readonly showToast: (options: ToastOptions) => number;
  readonly dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_ICON_CLASS: Record<FeedbackTone, string> = {
  info: "text-accent-secondary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

function isPersistent(tone: FeedbackTone): boolean {
  return tone === "warning" || tone === "danger";
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((options: ToastOptions) => {
    const id = nextId.current;
    nextId.current += 1;
    // Newest first; anything beyond the visible limit is dropped (oldest goes first).
    setToasts((current) => [{ ...options, id }, ...current].slice(0, MAX_VISIBLE_TOASTS));
    return id;
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider swipeDirection="down" label="Notification">
        {children}
        {toasts.map((toast) => {
          const Icon = TONE_ICON[toast.tone];
          return (
            <RadixToast.Root
              key={toast.id}
              type={toast.tone === "danger" ? "foreground" : "background"}
              duration={isPersistent(toast.tone) ? Infinity : TOAST_AUTO_DISMISS_MS}
              onOpenChange={(open) => {
                if (!open) {
                  dismissToast(toast.id);
                }
              }}
              className="flex w-full items-start gap-3 rounded-md border border-line-strong bg-surface-card p-4 shadow-level-3"
            >
              <Icon
                aria-hidden="true"
                className={cn("mt-px size-icon-md shrink-0", TONE_ICON_CLASS[toast.tone])}
              />
              <RadixToast.Description className="min-w-0 flex-1 text-small text-fg-primary">
                {toast.message}
              </RadixToast.Description>
              {toast.action ? (
                <RadixToast.Action
                  altText={toast.action.label}
                  onClick={toast.action.onSelect}
                  className="shrink-0 rounded-sm text-small font-semibold text-accent underline-offset-2 hover:underline"
                >
                  {toast.action.label}
                </RadixToast.Action>
              ) : null}
              <RadixToast.Close
                aria-label="Dismiss notification"
                className="inline-flex shrink-0 rounded-sm text-fg-secondary hover:text-fg-primary"
              >
                <X aria-hidden="true" className="size-icon-sm" />
              </RadixToast.Close>
            </RadixToast.Root>
          );
        })}
        <RadixToast.Viewport className="fixed inset-x-0 bottom-0 z-toast flex flex-col gap-2 p-4 outline-none md:right-0 md:left-auto md:w-panel" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (value === null) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return value;
}
