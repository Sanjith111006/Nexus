"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";

/**
 * Dialog (DESIGN.md §6.15). Focus moves in on open and back to the trigger on close
 * (Radix). Esc closes unless `preventClose` is set while a save is in progress.
 * Destructive confirmations must name the item and the consequences in `description`.
 */

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

interface DialogContentProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
  /** Buttons, Cancel first then the Primary/Danger action (bottom-right). */
  readonly actions?: ReactNode;
  readonly size?: "confirm" | "form";
  /** Blocks Esc / outside click / the close button, e.g. while saving. */
  readonly preventClose?: boolean;
}

export function DialogContent({
  title,
  description,
  children,
  actions,
  size = "confirm",
  preventClose = false,
}: DialogContentProps) {
  function block(event: Event) {
    if (preventClose) {
      event.preventDefault();
    }
  }

  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-dialog bg-scrim" />
      <RadixDialog.Content
        onEscapeKeyDown={block}
        onPointerDownOutside={block}
        onInteractOutside={block}
        {...(description ? {} : { "aria-describedby": undefined })}
        className={cn(
          "fixed top-1/2 left-1/2 z-dialog flex max-h-[calc(100dvh-var(--spacing-8))] w-[calc(100vw-var(--spacing-8))] -translate-1/2 flex-col",
          "rounded-lg border border-line-strong bg-surface-raised shadow-level-4",
          size === "confirm" ? "max-w-dialog" : "max-w-dialog-form",
        )}
      >
        <div className="flex items-start gap-4 p-6 pb-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <RadixDialog.Title className="text-h3 text-fg-primary">{title}</RadixDialog.Title>
            {description ? (
              <RadixDialog.Description className="text-body text-fg-secondary">
                {description}
              </RadixDialog.Description>
            ) : null}
          </div>
          <RadixDialog.Close asChild disabled={preventClose}>
            <IconButton label="Close" size="sm" icon={<X className="size-icon-md" />} />
          </RadixDialog.Close>
        </div>
        {children ? <div className="min-h-0 overflow-y-auto px-6 pb-4">{children}</div> : null}
        {actions ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-line-subtle px-6 py-4">
            {actions}
          </div>
        ) : null}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
