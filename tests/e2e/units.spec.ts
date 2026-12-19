import { expect, test } from "@playwright/test";

for (const width of [360, 1366]) {
  test(`100-unit funnel counts each cohort separately at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/#funnel");
    const choose = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await choose("Из 100");
    const units = page.locator(".unit-view");
    await expect(units.locator("use")).toHaveCount(200);
    for (const [stage, warm, hot] of [
      ["Входящие", 100, 100],
      ["Диалог", 64, 82],
      ["Заказ", 18, 61],
      ["Оплата", 7, 43],
    ] as const) {
      await choose(stage);
      await expect(units.locator(".warm .unit-active")).toHaveCount(warm);
      await expect(units.locator(".hot .unit-active")).toHaveCount(hot);
    }
    await choose("Горячие");
    await expect(units.locator("use")).toHaveCount(100);
    await expect(units.locator(".unit-active")).toHaveCount(43);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await choose("Потоки");
    await expect(page.locator(".funnel")).toHaveAttribute("data-mode", "hot");
    await expect(page.locator(".stream.hot")).toBeVisible();
  });
}
