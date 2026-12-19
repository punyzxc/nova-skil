import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("report loads without hydration errors, month controls and readable layout work", async ({ page, browser }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  testInfo.annotations.push({ type: "engine-version", description: browser.version() });
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Sales /2026");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
  await page.screenshot({ path: `docs/screenshots/compat-${testInfo.project.name}.png`, fullPage: true });
  for (const [name, warm, hot] of [["Июнь", "92", "9"], ["Июль", "127", "14"], ["Август", "176", "18"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".demand-chart.warm .sr-only")).toHaveText(warm);
    await expect(page.locator(".demand-chart.hot .sr-only")).toHaveText(hot);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const accessibility = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(accessibility.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) }))).toEqual([]);
  expect(errors).toEqual([]);
});

test("funnel modes retain proportional SVG cross-sections", async ({ page }) => {
  await page.goto("/#funnel");
  await page.getByRole("button", { name: "Горячие", exact: true }).click();
  for (const [index, percentage] of [100, 82, 61, 43].entries()) {
    const series = page.locator(".funnel-row").nth(index).locator(".funnel-series:not(.inactive)");
    await expect(series.locator(".funnel-value")).toHaveText(`${percentage}%`);
    await expect.poll(() => page.locator(".stream.hot rect").nth(index).evaluate(element => {
      const mark = element.getBoundingClientRect();
      const bounds = element.closest("svg")!.getBoundingClientRect();
      const vertical = matchMedia("(max-width: 740px)").matches;
      return Math.round((vertical ? mark.width / bounds.width : mark.height / bounds.height) * 100);
    })).toBe(percentage);
  }
  await page.getByRole("button", { name: "Тёплые", exact: true }).click();
  await expect(page.locator('[data-stage="paid"] .funnel-series:not(.inactive) .funnel-value')).toHaveText("7%");
  await page.getByRole("button", { name: "Сравнение", exact: true }).click();
  await expect(page.locator('[data-stage="paid"] .funnel-series:not(.inactive)')).toHaveCount(2);
});

test("planner native range, details, schedule and reset work", async ({ page }) => {
  await page.goto("/#workforce");
  await page.getByRole("button", { name: "Выбрать 6 менеджеров в смене" }).click();
  await expect(page.locator(".planner")).toHaveAttribute("data-status", "deficit");
  await expect(page.locator(".planner-metrics")).toContainText("114,3");
  const slider = page.getByRole("slider", { name: "Менеджеров в смене", exact: true });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".manager-count")).toHaveText("7");
  await expect(page.locator(".planner")).toHaveAttribute("data-status", "balance");
  const details = page.getByText("Параметры расчёта", { exact: true });
  await details.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Полезных часов за смену")).toBeVisible();
  await page.getByRole("button", { name: "6/1", exact: true }).click();
  await page.getByLabel("Полезных часов за смену").selectOption("8");
  await expect(page.locator(".staff-result")).toContainText("7 базовых + 2 в резерве = 9");
  await page.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(page.locator(".staff-result")).toContainText("10 базовых + 2 в резерве = 12");
  await expect(page.getByLabel("Полезных часов за смену")).toHaveValue("7");
});

test("recommendation anchors and denied clipboard have a usable fallback", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Показать рекомендацию", exact: true }).click();
  await expect(page).toHaveURL(/#recommendation$/);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("permission denied")) } }));
  await page.getByRole("button", { name: "Копировать рекомендацию", exact: true }).click();
  await expect(page.getByLabel("Рекомендация для ручного копирования")).toContainText("10 менеджеров");
  await expect(page.locator(".copy-status")).toContainText("скопируйте вручную");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
