import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

/**
 * Button (DESIGN.md §6.1). At most one `primary` per panel, dialog or form.
 * Labels are verbs ("Get route", "Save floor"), never "Submit" or "OK".
 */
export const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-md border",
    "text-small font-medium whitespace-nowrap no-underline select-none",
    "transition-colors motion-instant",
    "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
    // DESIGN.md §6.1: touch targets ≥ 44 px even when the visual is smaller.
    "before:absolute before:top-1/2 before:left-1/2 before:size-full before:min-h-touch before:min-w-touch before:-translate-1/2 before:content-['']",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-transparent bg-accent text-fg-on-accent enabled:hover:bg-accent/90 enabled:active:bg-accent/80 disabled:bg-accent/40",
        secondary:
          "border-line-strong bg-surface-card text-fg-primary enabled:hover:bg-surface-hover enabled:active:bg-surface-selected disabled:text-fg-muted",
        ghost:
          "border-transparent bg-transparent text-fg-secondary enabled:hover:bg-surface-hover enabled:hover:text-fg-primary enabled:active:bg-surface-selected disabled:text-fg-muted",
        danger:
          "border-transparent bg-danger text-fg-on-accent enabled:hover:bg-danger/90 enabled:active:bg-danger/80 disabled:bg-danger/40",
        dangerGhost:
          "border-transparent bg-transparent text-danger enabled:hover:bg-danger/12 enabled:active:bg-danger/20 disabled:text-fg-muted",
      },
      size: {
        sm: "h-control-sm px-3",
        md: "h-control px-4",
        lg: "h-control-lg px-6 text-body",
      },
      fullWidth: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "secondary", size: "md", fullWidth: false },
  },
);

type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">, ButtonVariantProps {
  readonly children: ReactNode;
  /** Icon shown before the label; replaced by a spinner while loading. */
  readonly leadingIcon?: ReactNode;
  /** Keeps the label, shows a spinner, disables the button and keeps its width. */
  readonly loading?: boolean;
  /** Renders the single child element (e.g. a Next.js `Link`) with button styling. */
  readonly asChild?: boolean;
  readonly ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant,
  size,
  fullWidth,
  leadingIcon,
  loading = false,
  asChild = false,
  disabled,
  className,
  children,
  type,
  ref,
  ...rest
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, fullWidth }), className);

  if (asChild) {
    return (
      <Slot.Root className={classes} {...rest}>
        {children}
      </Slot.Root>
    );
  }

  const icon = loading ? <Spinner size="sm" /> : leadingIcon;
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
