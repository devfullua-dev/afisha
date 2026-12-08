import { expect, type Page } from "@playwright/test";

export async function login(page: Page, userId: number, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByTestId(`login-${userId}`).click();
  await page.waitForURL((url) => url.pathname === next.split("?")[0]);
  await expect(page.getByTestId("current-user")).toBeVisible();
}
