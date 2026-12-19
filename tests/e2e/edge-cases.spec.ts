import { test, expect } from "@playwright/test";

test("planner extreme demand, hours, schedule and reserve remain coherent and fully reset", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#workforce");
  await page.getByText("Параметры расчёта", { exact: true }).click();
  await page.getByLabel("Полезных часов за смену").selectOption("6");
  const demand = page.getByRole("slider", { name: /Нужная работа/ });
  const reserve = page.getByRole("slider", { name: /Резерв к штату/ });
  await demand.focus();
  await page.keyboard.press("End");
  await reserve.focus();
  await page.keyboard.press("End");
  await expect(page.locator(".staff-result p")).toHaveText("28 базовых + 12 в резерве = 40 сотрудников");
  await expect(page.locator("#shift-managers-help")).toContainText("требуется 20");
  await page.getByRole("slider", { name: "Менеджеров в смене", exact: true }).focus();
  await page.keyboard.press("End");
  await expect(page.locator(".planner")).toHaveAttribute("data-status", "deficit");
  await expect(page.locator(".status-line")).toContainText("Не хватает 24 ч");
  await expect(page.locator(".staff-result p")).toHaveText("28 базовых + 12 в резерве = 40 сотрудников");

  await demand.focus();
  await page.keyboard.press("Home");
  await reserve.focus();
  await page.keyboard.press("Home");
  await page.getByLabel("Полезных часов за смену").selectOption("8");
  await page.getByRole("button", { name: "6/1", exact: true }).click();
  await expect(page.locator(".staff-result p")).toHaveText("4 базовых + 0 в резерве = 4 сотрудника");
  await expect(page.locator(".planner")).toHaveAttribute("data-status", "reserve");

  await page.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(demand).toHaveValue("48");
  await expect(reserve).toHaveValue("20");
  await expect(page.getByLabel("Полезных часов за смену")).toHaveValue("7");
  await expect(page.getByRole("button", { name: "5/2", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".manager-count")).toHaveText("7");
  await expect(page.locator(".staff-result p")).toHaveText("10 базовых + 2 в резерве = 12 сотрудников");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("rendered funnel lengths match the selected cohort after interrupted mode changes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#funnel");
  for (const mode of ["Горячие", "Тёплые", "Горячие"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
  }
  const hot = [100, 82, 61, 43];
  for (const [index, value] of hot.entries()) {
    const series = page.locator(".funnel-row").nth(index).locator(".funnel-series:not(.inactive)");
    await expect(series.locator(".funnel-value")).toHaveText(`${value}%`);
    await expect.poll(() => page.locator(".stream.hot rect").nth(index).evaluate(element => {
      const mark = element.getBoundingClientRect();
      const bounds = element.closest("svg")!.getBoundingClientRect();
      const vertical = matchMedia("(max-width: 740px)").matches;
      return Math.round((vertical ? mark.width / bounds.width : mark.height / bounds.height) * 100);
    })).toBe(value);
  }
  await page.getByRole("button", { name: "Сравнение", exact: true }).click();
  const paid = page.locator('[data-stage="paid"]');
  await expect(paid.locator(".funnel-series:not(.inactive)")).toHaveCount(2);
  await expect.poll(() => page.locator(".stream.warm rect").last().evaluate(element =>
    Math.round(element.getBoundingClientRect().width / element.closest("svg")!.getBoundingClientRect().width * 100)
  )).toBe(7);
});

test("rapid month reversals cancel previous numeric trajectories without overshoot", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#demand");
  const frames = await page.evaluate(async () => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".demand-controls button")];
    const visual = document.querySelector(".demand-chart.warm .animated-number > [aria-hidden=true]")!;
    const accessible = document.querySelector(".demand-chart.warm .animated-number > .sr-only")!;
    const samples: number[] = [];
    for (const [index, target] of [[0, 92], [2, 176], [0, 92], [1, 127]]) {
      buttons[index].click();
      await new Promise(requestAnimationFrame);
      if (Number(accessible.textContent) !== target) throw new Error("Accessible target lagged behind selected month");
      samples.push(Number(visual.textContent));
      await new Promise(resolve => setTimeout(resolve, 35));
    }
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(Number(visual.textContent));
    }
    return samples;
  });
  expect(Math.min(...frames)).toBeGreaterThanOrEqual(92);
  expect(Math.max(...frames)).toBeLessThanOrEqual(176);
  expect(frames.at(-1)).toBe(127);
});

test("touch controls work in a fresh mobile context and intermediate widths do not overflow", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto("http://127.0.0.1:3000/#demand");
    await page.getByRole("button", { name: "Июнь", exact: true }).tap();
    await expect(page.locator(".demand-chart.warm .animated-number > .sr-only")).toHaveText("92");
    await page.getByRole("button", { name: "Увеличить число менеджеров" }).tap();
    await expect(page.locator(".manager-count")).toHaveText("8");
    await page.getByRole("button", { name: "Уменьшить число менеджеров" }).tap();
    await expect(page.locator(".manager-count")).toHaveText("7");
    for (const width of [414, 600, 650, 651, 900, 901]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflow at ${width}px`).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("keyboard skip and recommendation anchors preserve the expected reading order", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", {name:"Изучить отчёт"})).toBeFocused();
  await page.keyboard.press("Tab");
  const recommendation = page.getByRole("link", { name: "Показать рекомендацию", exact: true });
  await expect(recommendation).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Копировать рекомендацию", exact: true })).toBeFocused();
  // The native fragment jump uses smooth scrolling; assert its settled state.
  await expect.poll(() => page.evaluate(() => {
    const active = document.activeElement!.getBoundingClientRect();
    const navigation = document.querySelector(".report-nav")!.getBoundingClientRect();
    return active.top >= navigation.bottom && active.bottom <= innerHeight;
  })).toBe(true);
});

test("tablet touch targets remain large enough despite desktop table styles", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3000");
    const targets = await page.evaluate(() => {
      const selectors = [".step-button", ".scenario-table button", ".demand-controls button", ".header-link", ".advanced-settings summary", "#shift-managers"];
      return selectors.flatMap(selector => [...document.querySelectorAll(selector)].map(element => ({ selector, height:element.getBoundingClientRect().height })));
    });
    for (const target of targets) expect(target.height, `${target.selector} touch height`).toBeGreaterThanOrEqual(44);
  } finally {
    await context.close();
  }
});
