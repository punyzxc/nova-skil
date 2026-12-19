import { test, expect } from "@playwright/test";

test("evening allocation and roster follow the scenario, including a fresh shared link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#operations");
  const range = page.locator("#evening-count");
  await expect(range).toBeEnabled();
  await range.focus();
  await page.keyboard.press("End");
  await expect(range).toHaveValue("7");
  await expect(page.locator(".evening-result .sr-only")).toHaveText("28");
  await page.getByRole("button", { name: "Выбрать 6 менеджеров в смене" }).click();
  await expect(range).toHaveValue("6");
  const summary = page.locator(".scenario-decision");
  await expect(summary).toContainText("Не хватает 6 ч");
  await expect(summary).toContainText("24 чел.-ч");
  await expect(summary).toContainText("в штате нужно 9 чел.");
  await page.getByRole("button", { name: "Копировать сценарий" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Итого для выбранной смены — 11 чел.",
  );
  await page.getByRole("button", { name: "Скопировать ссылку" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("managers=6");
  await page.goto(link);
  await page.reload();
  await expect(range).toHaveValue("6");
  await expect(page.locator(".dial-number")).toHaveText("64%");
  await expect(summary).toContainText("Не хватает 6 ч");
  await page.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(range).toHaveValue("4");
  await expect(page).toHaveURL(/\/#workforce$/);
});

test("scenario never changes historical demand or baseline staffing", async ({ page }) => {
  await page.goto("/?dailyHours=120&managers=16&eveningManagers=0&productiveHours=6#recommendation");
  await expect(page.locator(".scenario-decision")).toContainText("Не хватает 24 ч");
  await expect(page.locator(".scenario-decision")).toContainText("без менеджеров");
  await expect(page.locator(".staff-equation")).toContainText("12 человек");
  await expect(page.locator(".demand-chart.warm .sr-only")).toHaveText("176");
});
