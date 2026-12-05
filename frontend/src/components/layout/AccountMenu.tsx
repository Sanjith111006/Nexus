"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/components/feedback/Toast";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";

const ROLE_LABEL = { USER: "User", ADMIN: "Admin" } as const;

/** Account menu for logged-in users: name, role, Log out (DESIGN.md §7.1). */
export function AccountMenu() {
  const { user, logout } = useCurrentUser();
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  if (!user) {
    return null;
  }

  async function handleLogout() {
    // Leave Admin first: once the user is a guest, AdminGate would send them to the login page.
    if (pathname.startsWith("/admin")) {
      router.replace("/");
    }
    await logout().catch(() => undefined);
    showToast({ tone: "success", message: "You're logged out." });
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="inline-flex h-control max-w-menu items-center gap-2 rounded-md px-3 text-small text-fg-primary hover:bg-surface-hover">
        <span className="truncate">{user.name}</span>
        <ChevronDown aria-hidden="true" className="size-icon-sm shrink-0 text-fg-secondary" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-popover min-w-menu rounded-md border border-line-strong bg-surface-card p-1 shadow-level-3"
        >
          <DropdownMenu.Label className="flex flex-col px-3 py-2">
            <span className="truncate text-small font-medium text-fg-primary">{user.name}</span>
            <span className="text-caption text-fg-secondary">{ROLE_LABEL[user.role]}</span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="my-1 h-px bg-line-subtle" />
          <DropdownMenu.Item
            onSelect={() => void handleLogout()}
            className="flex h-control cursor-pointer items-center gap-2 rounded-sm px-3 text-small text-fg-primary outline-none data-highlighted:bg-surface-hover"
          >
            <LogOut aria-hidden="true" className="size-icon-sm text-fg-secondary" />
            Log out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
