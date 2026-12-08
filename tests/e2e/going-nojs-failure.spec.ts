import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/**
 * «Піду» without JavaScript when every write fails. Needs FAIL_RATE=1, so this
 * file starts its own `next start` on the production build the main e2e server
 * has already made (separate port and throw-away database).
 */
const PORT = Number(process.env.E2E_FAIL_PORT ?? 3101);
const BASE = `http://localhost:${PORT}`;
const DB = path.join("data", "e2e-fail.db");

let server: ChildProcess | null = null;

test.beforeAll(async () => {
  test.setTimeout(90_000);
  for (const s of ["", "-wal", "-shm"]) fs.rmSync(DB + s, { force: true });
  server = spawn(process.execPath, [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT)], {
    env: { ...process.env, FAIL_RATE: "1", DATABASE_PATH: DB, SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret" },
    stdio: "ignore",
  });
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(`${BASE}/login`)).ok) break;
    } catch {
      /* not up yet */
    }
    if (Date.now() > deadline) throw new Error(`FAIL_RATE=1 server did not start on ${BASE}`);
    await new Promise((r) => setTimeout(r, 300));
  }
});

test.afterAll(() => {
  server?.kill();
});

test.use({ baseURL: BASE, javaScriptEnabled: false });

test("без JS: збій «Піду» на афіші → повернення з goingError і повідомлення біля кнопки цієї картки", async ({ page }) => {
  await login(page, 5, "/?city=lviv&page=1");
  await page.goto("/?city=lviv");
  const card = page.getByTestId("event-card").first();
  const id = await card.getAttribute("data-event-id");
  const before = await card.getByTestId("going-count").innerText();
  const pressed = await card.getByTestId("going-button").getAttribute("aria-pressed");

  await card.getByTestId("going-button").click();

  await expect(page).toHaveURL(new RegExp(`[?&]goingError=${id}(&|$)`));
  await expect(page).toHaveURL(/[?&]city=lviv(&|$)/); // filters survive
  const failed = page.locator(`[data-testid="event-card"][data-event-id="${id}"]`);
  await expect(failed.getByRole("alert")).toContainText("Не вдалося зберегти позначку");
  await expect(failed.getByTestId("going-button")).toHaveAttribute("aria-pressed", pressed ?? "false"); // unchanged
  await expect(failed.getByTestId("going-count")).toHaveText(before);
  await expect(page.getByRole("alert")).toHaveCount(1); // only next to that button

  // The marker does not stick to filters or pagination.
  await page.getByRole("button", { name: "Показати" }).click();
  await expect(page).not.toHaveURL(/goingError/);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("без JS: збій «Піду» на сторінці події → повідомлення біля кнопки", async ({ page }) => {
  await login(page, 5, "/events/7");
  const pressed = await page.getByTestId("going-button").getAttribute("aria-pressed");
  const before = await page.getByTestId("going-count").innerText();
  await page.getByTestId("going-button").click();

  await expect(page).toHaveURL(/\/events\/7\?goingError=7$/);
  await expect(page.getByRole("alert")).toContainText("Не вдалося зберегти позначку");
  await expect(page.getByTestId("going-button")).toHaveAttribute("aria-pressed", pressed ?? "false");
  await expect(page.getByTestId("going-count")).toHaveText(before);
  await expect(page.getByTestId("description")).toBeVisible();
});
