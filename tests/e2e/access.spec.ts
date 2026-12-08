import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("/me без входа → страница входа", async ({ page }) => {
  await page.goto("/me");
  await expect(page).toHaveURL(/\/login\?next=%2Fme/);
});

test("/studio обычному пользователю → 403, организатору → только свои события", async ({ page }) => {
  await login(page, 4, "/");
  const res = await page.goto("/studio");
  expect(res?.status()).toBe(403);
  await expect(page.getByTestId("forbidden")).toBeVisible();

  await login(page, 1, "/studio");
  await expect(page.getByTestId("studio-events")).toBeVisible();
  const ids = await page.locator("[data-testid=studio-events] tbody tr").evaluateAll((rows) =>
    rows.map((r) => r.getAttribute("data-event-id")),
  );
  expect(ids.length).toBeGreaterThan(0);
  // someone else's event is not editable (404)
  const foreign = await page.request.get("/studio/9999");
  expect(foreign.status()).toBe(404);
});

test("два пользователя по очереди в одном браузере не видят данные друг друга", async ({ page }) => {
  await login(page, 7, "/me");
  await expect(page.getByTestId("me-owner")).toContainText("Гліб");
  const glebEvents = await page.locator("[data-testid=my-events] [data-event-id]").evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-event-id")),
  );

  await login(page, 8, "/me");
  await expect(page.getByTestId("me-owner")).toContainText("Дарина");
  await expect(page.getByTestId("me-owner")).not.toContainText("Гліб");
  const darinaEvents = await page.locator("[data-testid=my-events] [data-event-id]").evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-event-id")),
  );
  expect(darinaEvents).not.toEqual(glebEvents);

  // the browser must not serve a cached copy of A's page
  const res = await page.request.get("/me");
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("два пользователя одновременно из разных браузеров", async ({ browser }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pa = await a.newPage();
  const pb = await b.newPage();
  await Promise.all([login(pa, 9, "/me"), login(pb, 10, "/me")]);
  await Promise.all([pa.reload(), pb.reload()]);
  await expect(pa.getByTestId("me-owner")).toContainText("Єгор");
  await expect(pb.getByTestId("me-owner")).toContainText("Жанна");
  await expect(pa.getByTestId("current-user")).toHaveText("Єгор");
  await expect(pb.getByTestId("current-user")).toHaveText("Жанна");
  await a.close();
  await b.close();
});
