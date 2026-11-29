/** Primary top-bar links (DESIGN.md §7.1). Admin appears only for admins; Analytics is Post-MVP. */
export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly adminOnly?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/navigate", label: "Navigate" },
  { href: "/explore", label: "Explore" },
  { href: "/algorithms", label: "Algorithms" },
  { href: "/admin", label: "Admin", adminOnly: true },
];

/** Page names shown in the compact top bar below `bp.md`. */
export const PAGE_TITLES: Readonly<Record<string, string>> = {
  "/navigate": "Navigate",
  "/explore": "Explore",
  "/algorithms": "Algorithms",
  "/login": "Log in",
  "/admin": "Admin",
};

export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function pageTitleFor(pathname: string): string | null {
  const match = Object.keys(PAGE_TITLES).find((href) => isCurrentPath(pathname, href));
  return match ? (PAGE_TITLES[match] ?? null) : null;
}
