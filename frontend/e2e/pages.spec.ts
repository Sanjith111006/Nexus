import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, seedMap } from "./support/fixtures";

test.describe("public pages, security headers and accessibility", () => {
  test("landing lists the seed building and sends security headers (T20.2)", async ({
    page,
    request,
  }) => {
    const map = await seedMap(request);
    const response = await page.goto("/");
    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    await expect(page.getByRole("heading", { name: "Find any room. Every floor." })).toBeVisible();
    await expect(page.getByRole("heading", { name: map.building.name })).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  for (const path of ["/explore", "/algorithms", "/login", "/this-page-does-not-exist"]) {
    test(`${path} has no serious accessibility violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expectNoSeriousA11yViolations(page);
    });
  }

  test("unknown URLs show the 404 page", async ({ page }) => {
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { name: "This page doesn't exist." })).toBeVisible();
  });
});
