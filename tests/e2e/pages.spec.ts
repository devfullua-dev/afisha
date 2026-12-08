import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("без JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("афиша и фильтры работают, список в HTML", async ({ page }) => {
    await page.goto("/?city=lviv&sort=desc");
    await expect(page.getByTestId("event-card").first()).toBeVisible();
    expect(await page.getByTestId("event-card").count()).toBeLessThanOrEqual(20);
    await expect(page.locator(".card-meta").first()).toContainText("Львов");
    await page.selectOption('select[name="category"]', "concerts");
    await page.getByRole("button", { name: "Показать" }).click();
    await expect(page).toHaveURL(/category=concerts/);
  });

  test("страница события: описание сразу, места — во фрейме", async ({ page }) => {
    await page.goto("/events/3");
    await expect(page.getByTestId("description")).toBeVisible();
    await expect(page.frameLocator("iframe.seats-frame").locator("body")).toContainText("Свободных мест", {
      timeout: 8_000,
    });
  });
});

test("описание не ждёт сервис билетов (2 с)", async ({ page }) => {
  const started = Date.now();
  await page.goto("/events/42", { waitUntil: "commit" });
  await expect(page.getByTestId("description")).toBeVisible();
  const descriptionAt = Date.now() - started;
  await expect(page.getByTestId("seats")).toBeVisible({ timeout: 8_000 });
  expect(descriptionAt).toBeLessThan(1_800);
});

test("несуществующее событие → 404", async ({ page }) => {
  const res = await page.goto("/events/123456");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Событие не найдено" })).toBeVisible();
});

test("фильтры в URL: назад/вперёд и ссылку можно отправить", async ({ page }) => {
  await page.goto("/");
  await page.selectOption('select[name="city"]', "odesa");
  await page.getByRole("button", { name: "Показать" }).click();
  await expect(page).toHaveURL(/city=odesa/);
  await expect(page.locator(".card-meta").first()).toContainText("Одесса");
  await page.getByRole("link", { name: "2", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.goBack();
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page).toHaveURL(/city=odesa/);
  await page.goBack();
  await expect(page).not.toHaveURL(/city=/);
});

test("кабинет: ошибки у полей и изменение сразу видно на странице события", async ({ page }) => {
  await login(page, 2, "/studio");
  await page.locator("[data-testid=studio-events] a", { hasText: "Редактировать" }).first().click();
  await expect(page).toHaveURL(/\/studio\/\d+$/);
  const eventId = page.url().split("/").pop();

  // client-side validation
  await page.fill("#f-price", "-1");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByTestId("error-price")).toBeVisible();

  await page.fill("#f-price", "4321");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByTestId("form-success")).toBeVisible();

  await page.goto(`/events/${eventId}`);
  await expect(page.getByTestId("price")).toHaveText("4 321 ₴");
});

test("комментарий появляется сразу и виден другому пользователю без перезагрузки", async ({ browser }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pa = await a.newPage();
  const pb = await b.newPage();
  await login(pa, 11, "/events/15");
  await login(pb, 12, "/events/15");
  const text = `Привет из e2e ${Date.now()}`;
  await pa.fill("#comment-text", text);
  await pa.getByRole("button", { name: "Отправить" }).click();
  const mine = pa.getByTestId("comment-list").locator("li", { hasText: text });
  await expect(mine).toHaveAttribute("data-status", "sending", { timeout: 300 });
  await expect(mine).toHaveAttribute("data-status", "sent");
  await expect(pb.getByTestId("comment-list")).toContainText(text, { timeout: 15_000 });
  await a.close();
  await b.close();
});
