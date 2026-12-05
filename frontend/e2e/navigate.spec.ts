import { expect, test } from "@playwright/test";
import {
  HAS_ADMIN,
  adminApi,
  choosePlace,
  expectNoSeriousA11yViolations,
  locationNamed,
  onCleanup,
  runCleanup,
  seedMap,
} from "./support/fixtures";

test.afterEach(runCleanup);

test.describe("J1 — find a route", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("a first-time visitor finds a cross-floor route on a phone", async ({ page, request }) => {
    const map = await seedMap(request);
    const lab = locationNamed(map, "Computer Networks Lab");
    const started = Date.now();
    await page.goto(`/navigate?building=${map.building.id}`);
    await choosePlace(page, "From", "Main", /Main Entrance/);
    await choosePlace(page, "To", "Networks", /Computer Networks Lab/);
    await page.getByRole("button", { name: "Get route" }).click();

    await expect(page.getByRole("list", { name: "Directions" })).toContainText(
      `Arrive at ${lab.name}`,
    );
    await expect(page.getByRole("region", { name: "Route summary" })).toContainText("floor change");
    expect(Date.now() - started).toBeLessThan(60_000);
    await expectNoSeriousA11yViolations(page);
  });
});

test.describe("J2 — accessible route", () => {
  test("wheelchair routes never use stairs", async ({ page, request }) => {
    const map = await seedMap(request);
    const from = locationNamed(map, "Main Entrance");
    const to = locationNamed(map, "Computer Networks Lab");
    await page.goto(
      `/navigate?building=${map.building.id}&from=l${from.id}&to=l${to.id}&wheelchair=1`,
    );
    await expect(page.getByRole("switch", { name: "Avoid stairs" })).toBeDisabled();
    await page.getByRole("button", { name: "Get route" }).click();
    const steps = page.getByRole("list", { name: "Directions" });
    await expect(steps).toContainText("elevator");
    // Landmarks may be named after stairs ("Turn left at Stairs A"); no step may take them.
    await expect(steps).not.toContainText(/take the stairs/i);
    await expect(page.getByRole("region", { name: "Route summary" })).toContainText(
      "Wheelchair accessible",
    );
  });

  test("with every elevator out of service, the stairs route is shown only on request", async ({
    page,
    request,
  }) => {
    test.skip(!HAS_ADMIN, "needs E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");
    const map = await seedMap(request);
    const admin = await adminApi();
    const elevators = map.edges.filter((edge) => edge.type === "ELEVATOR" && edge.available);
    {
      for (const edge of elevators) {
        onCleanup(() => admin.setAvailable(edge.id, true));
        await admin.setAvailable(edge.id, false);
      }
      const from = locationNamed(map, "Main Entrance");
      const to = locationNamed(map, "Computer Networks Lab");
      await page.goto(
        `/navigate?building=${map.building.id}&from=l${from.id}&to=l${to.id}&wheelchair=1`,
      );
      await page.getByRole("button", { name: "Get route" }).click();
      // The banner (the same text is also announced in a screen-reader live region).
      await expect(
        page.getByRole("alert").filter({ hasText: "No accessible route is available." }),
      ).toBeVisible();
      await expect(page.getByRole("list", { name: "Directions" })).toHaveCount(0);

      await page.getByRole("button", { name: "Show route with stairs" }).click();
      await expect(
        page.getByText("This route uses stairs. It isn't wheelchair accessible."),
      ).toBeVisible();
      await expect(page.getByRole("list", { name: "Directions" })).toContainText(
        /take the stairs/i,
      );
    }
  });
});

test.describe("J3 — live reroute", () => {
  test("blocking a corridor on the route delivers a new route within 3 s (SC-5)", async ({
    page,
    request,
  }) => {
    test.skip(!HAS_ADMIN, "needs E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD");
    const map = await seedMap(request);
    const admin = await adminApi();
    const from = locationNamed(map, "Main Entrance");
    const to = locationNamed(map, "Computer Networks Lab");
    await page.goto(`/navigate?building=${map.building.id}&from=l${from.id}&to=l${to.id}`);

    const routeResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/navigation/route"),
    );
    await page.getByRole("button", { name: "Get route" }).click();
    const route = await (await routeResponse).json();
    await expect(page.getByRole("list", { name: "Directions" })).toBeVisible();
    // Block the floor-change edge: every cross-floor route uses one.
    const cause = map.edges.find(
      (edge) =>
        route.edgeIds.includes(edge.id) && (edge.type === "STAIRS" || edge.type === "ELEVATOR"),
    );
    expect(cause, "the route should change floor").toBeTruthy();
    if (!cause) return;

    // Give the subscription a moment to register before the closure.
    await page.waitForTimeout(500);
    const blockedAt = Date.now();
    {
      onCleanup(() => admin.unblock(cause.id));
      await admin.block(cause.id, "E2E reroute check");
      await expect(page.getByText(/Route updated — .* is closed\./).first()).toBeVisible({
        timeout: 3_000,
      });
      expect(Date.now() - blockedAt).toBeLessThan(3_000);
      await expect(page.getByRole("list", { name: "Directions" })).toBeVisible();
    }
  });
});
