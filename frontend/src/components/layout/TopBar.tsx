"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { LiveIndicator } from "@/components/feedback/LiveIndicator";
import { Skeleton } from "@/components/feedback/Skeleton";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";
import { LOGIN_PATH, loginHref } from "@/lib/auth/nextPath";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./AccountMenu";
import { NAV_ITEMS, isCurrentPath, pageTitleFor } from "./navItems";

const MOBILE_MENU_ID = "top-bar-menu";

/**
 * Top bar on every page (DESIGN.md §7.1): wordmark, primary links (Admin only for admins),
 * Log in or the account menu. Below `bp.md` the links move into a menu.
 */
export function TopBar() {
  const pathname = usePathname();
  const { state, isAdmin } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const pageTitle = pageTitleFor(pathname);

  function renderLinks(layout: "bar" | "menu") {
    return items.map((item) => {
      const current = isCurrentPath(pathname, item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={current ? "page" : undefined}
          onClick={() => setMenuOpen(false)}
          className={cn(
            "inline-flex items-center text-small font-medium no-underline transition-colors motion-instant",
            layout === "bar" ? "h-topbar border-b-2" : "h-control-lg border-l-2 pl-3",
            current
              ? "border-accent text-fg-primary"
              : "border-transparent text-fg-secondary hover:text-fg-primary",
          )}
        >
          {item.label}
        </Link>
      );
    });
  }

  let account = null;
  if (state.status === "loading") {
    account = <Skeleton className="h-control-sm w-16" />;
  } else if (state.status === "authenticated") {
    account = <AccountMenu />;
  } else if (pathname !== LOGIN_PATH) {
    account = (
      <Button asChild variant="secondary" size="sm">
        <Link href={loginHref(pathname)}>Log in</Link>
      </Button>
    );
  }

  return (
    <header className="relative z-panel border-b border-line-subtle bg-surface-raised pt-[env(safe-area-inset-top)]">
      <div className="flex h-topbar items-center gap-6 px-4 md:px-6">
        <Link
          href="/"
          className="text-h3 font-semibold tracking-[0.04em] text-fg-primary no-underline"
        >
          NEXUS
        </Link>
        {pageTitle ? (
          <span className="truncate text-small text-fg-secondary md:hidden">{pageTitle}</span>
        ) : null}
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {renderLinks("bar")}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LiveIndicator />
          {account}
          <IconButton
            className="md:hidden"
            label={menuOpen ? "Close menu" : "Open menu"}
            hideTooltip
            aria-expanded={menuOpen}
            aria-controls={MOBILE_MENU_ID}
            icon={menuOpen ? <X className="size-icon-lg" /> : <Menu className="size-icon-lg" />}
            onClick={() => setMenuOpen((open) => !open)}
          />
        </div>
      </div>
      {menuOpen ? (
        <nav
          id={MOBILE_MENU_ID}
          aria-label="Main"
          className="flex flex-col gap-1 border-t border-line-subtle bg-surface-raised px-4 py-2 md:hidden"
        >
          {renderLinks("menu")}
        </nav>
      ) : null}
    </header>
  );
}
