import type { HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

const CARD_CLASS = "rounded-md border border-line-subtle bg-surface-card p-4";

/** Card (DESIGN.md §6.12). Never nest cards inside cards. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(CARD_CLASS, className)} {...rest} />;
}

interface CardLinkProps {
  readonly href: string;
  readonly children: ReactNode;
  readonly className?: string;
  readonly "aria-label"?: string;
}

/** Clickable card: one link target, hover surface and a focus ring on the whole card. */
export function CardLink({ href, children, className, ...rest }: CardLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        CARD_CLASS,
        "block no-underline transition-colors motion-instant hover:bg-surface-hover",
        className,
      )}
      {...rest}
    >
      {children}
    </Link>
  );
}
