import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, locationNamed, seedMap } from "./support/fixtures";

test("J4 — choosing a place in Explore opens Navigate with it as the destination", async ({
  page,
  request,
}) => {
  const map = await seedMap(request);
  const lab = locationNamed(map, "Computer Networks Lab");
  await page.goto(`/explore?building=${map.building.id}&floor=${lab.floorId}`);
  await page
    .getByRole("list", { name: /Places on/ })
    .getByRole("button", { name: /Computer Networks Lab/ })
    .click();
  await expect(page.getByRole("heading", { name: lab.name })).toBeVisible();
  await expectNoSeriousA11yViolations(page);

  await page.getByRole("link", { name: /Navigate here/ }).click();
  await expect(page).toHaveURL(new RegExp(`/navigate\\?building=${map.building.id}&to=l${lab.id}`));
  await expect(page.getByRole("combobox", { name: "To", exact: true })).toHaveValue(
    /Computer Networks Lab/,
  );
});

test("J6 — both algorithms find routes of equal distance", async ({ page, request }) => {
  const map = await seedMap(request);
  const from = locationNamed(map, "Main Entrance");
  const to = locationNamed(map, "Computer Networks Lab");
  await page.goto(`/algorithms?building=${map.building.id}&from=l${from.id}&to=l${to.id}`);
  await page.getByRole("button", { name: "Run comparison" }).click();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  const distanceRow = table.getByRole("row", { name: /Distance/ });
  const cells = await distanceRow.getByRole("cell").allTextContents();
  expect(cells.length).toBeGreaterThanOrEqual(2);
  expect(new Set(cells.map((text) => text.replace(/\s+/g, " ").trim()).filter(Boolean)).size).toBe(
    1,
  );
  await expectNoSeriousA11yViolations(page);
});
