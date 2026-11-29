import { vi } from "vitest";

/**
 * Controllable stand-in for `next/navigation`. Use with:
 *   vi.mock("next/navigation", () => import("../support/navigation").then((m) => m.navigationModule));
 */
export const router = {
  push: vi.fn<(href: string) => void>(),
  replace: vi.fn<(href: string) => void>(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

let pathname = "/";
let searchParams = new URLSearchParams();

export function setLocation(path: string, query = ""): void {
  pathname = path;
  searchParams = new URLSearchParams(query);
}

export function resetNavigation(): void {
  setLocation("/");
  for (const fn of Object.values(router)) {
    fn.mockReset();
  }
}

export const navigationModule = {
  useRouter: () => router,
  usePathname: () => pathname,
  useSearchParams: () => searchParams,
};
