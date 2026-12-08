import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("вход → «Пойду» на афише → событие появилось в /me (и отметка видна везде)", async ({ page }) => {
  await login(page, 4, "/");

  // first card the user is not going to yet
  const candidate = page.getByTestId("event-card").filter({ has: page.locator('button[aria-pressed="false"]') }).first();
  const eventId = await candidate.getAttribute("data-event-id");
  // pin the card by id (the filter above would jump to another card after the click)
  const card = page.locator(`[data-testid="event-card"][data-event-id="${eventId}"]`);
  const title = (await card.locator(".card-title").innerText()).trim();
  const counter = card.getByTestId("going-count");
  const before = Number((await counter.innerText()).replace(/\D/g, ""));

  const save = page.waitForResponse((r) => r.url().endsWith(`/api/events/${eventId}/going`) && r.status() === 200);
  await card.getByTestId("going-button").click();
  // optimistic: changes immediately, before the 500 ms write finishes
  await expect(card.getByTestId("going-button")).toHaveAttribute("aria-pressed", "true", { timeout: 300 });
  await expect(counter).toHaveText(`Пойдут: ${before + 1}`);
  await save;

  await page.getByRole("link", { name: "Мои события" }).click();
  await expect(page).toHaveURL(/\/me$/);
  const mine = page.getByTestId("my-events");
  await expect(mine.locator(`[data-event-id="${eventId}"]`)).toBeVisible();
  await expect(mine).toContainText(title);

  // the mark is also on the event page after navigation
  await page.goto(`/events/${eventId}`);
  await expect(page.getByTestId("going-button")).toHaveAttribute("aria-pressed", "true");
});

test("7 быстрых нажатий: экран и сервер совпадают, счётчик не задваивается", async ({ page, request }) => {
  await login(page, 5, "/events/7");
  const button = page.getByTestId("going-button");
  const counter = page.getByTestId("going-count");
  const startPressed = (await button.getAttribute("aria-pressed")) === "true";
  const startCount = Number((await counter.innerText()).replace(/\D/g, ""));

  for (let i = 0; i < 7; i += 1) await button.click({ delay: 10 });
  await expect(button).toHaveAttribute("aria-busy", "false", { timeout: 10_000 });

  const expectedPressed = !startPressed;
  await expect(button).toHaveAttribute("aria-pressed", String(expectedPressed));
  const expectedCount = startCount + (expectedPressed ? 1 : -1);
  await expect(counter).toHaveText(`Пойдут: ${expectedCount}`);

  // server agrees: a fresh page load shows the same state
  await page.reload();
  await expect(page.getByTestId("going-button")).toHaveAttribute("aria-pressed", String(expectedPressed));
  await expect(page.getByTestId("going-count")).toHaveText(`Пойдут: ${expectedCount}`);
  void request;
});

test("отметка со страницы события видна на афише после «назад»", async ({ page }) => {
  await login(page, 6, "/");
  const firstCard = page.getByTestId("event-card").first();
  const eventId = await firstCard.getAttribute("data-event-id");
  const wasPressed = (await firstCard.getByTestId("going-button").getAttribute("aria-pressed")) === "true";

  await firstCard.locator(".card-title a").click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId}$`));
  await page.getByTestId("going-button").click();
  await expect(page.getByTestId("going-button")).toHaveAttribute("aria-busy", "false");
  await page.goBack();
  await expect(
    page.locator(`[data-testid="event-card"][data-event-id="${eventId}"]`).getByTestId("going-button"),
  ).toHaveAttribute("aria-pressed", String(!wasPressed));
});
