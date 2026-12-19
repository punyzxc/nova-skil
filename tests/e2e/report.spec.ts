import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";

test("summary, source data and functional recommendation link", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Sales /2026");
  await expect(page.locator(".kpi").first()).toContainText("91,3");
  await expect(page.locator(".staff-equation")).toContainText("10");
  await expect(page.locator(".report-section")).toHaveCount(4);
  await page.getByRole("link", { name: "Показать рекомендацию" }).click();
  await expect(page).toHaveURL(/#recommendation$/);
  await expect(page.getByRole("heading", { name: "Рекомендация по переходу" })).toBeInViewport();
  expect(errors).toEqual([]);
});

test("month selection updates each cohort without fabricating observations", async ({ page }) => {
  await page.goto("/#demand");
  const warm = page.locator(".demand-chart.warm .chart-metric");
  const hot = page.locator(".demand-chart.hot .chart-metric");
  for (const [month, w, h] of [["Июнь", "92", "9"], ["Июль", "127", "14"], ["Август", "176", "18"]]) {
    await page.getByRole("button", { name: month, exact: true }).click();
    await expect(warm).toContainText(w);
    await expect(hot).toContainText(h);
    await expect(page.getByRole("button", { name: month, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator(".chart-svg rect")).toHaveCount(6);
});

test("funnel modes keep accurate proportions and stage positions", async ({ page }) => {
  await page.goto("/#funnel");
  const paid = page.locator('[data-stage="paid"]');
  await expect(paid.locator(".funnel-value")).toHaveText(["7%", "43%"]);
  const originalY = await paid.evaluate(e => e.getBoundingClientRect().top + window.scrollY);
  await page.getByRole("button", { name: "Горячие", exact: true }).click();
  await expect(paid.locator(".funnel-series:not(.inactive) .funnel-value")).toHaveText("43%");
  await expect(paid.locator(".funnel-series.inactive")).toBeHidden();
  expect(Math.abs(await paid.evaluate(e => e.getBoundingClientRect().top + window.scrollY) - originalY)).toBeLessThan(2);
  await page.getByRole("button", { name: "Тёплые", exact: true }).click();
  await expect(paid.locator(".funnel-series:not(.inactive) .funnel-value")).toHaveText("7%");
  await page.getByRole("button", { name: "Сравнение", exact: true }).click();
  await expect(paid.locator(".funnel-series:not(.inactive)")).toHaveCount(2);
  await expect(page.locator(".insight-number")).toContainText("6,14");
});

test("planner deficit, balance and reserve through keyboard and scenario buttons", async ({ page }) => {
  await page.goto("/#workforce");
  const planner = page.locator(".planner");
  await expect(planner).toHaveAttribute("data-status", "balance");
  await page.getByRole("slider", { name: "Менеджеров в смене", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(planner).toHaveAttribute("data-status", "deficit");
  await expect(page.locator(".planner-metrics")).toContainText("114,3");
  await expect(page.locator(".planner-metrics")).toContainText(/[-−]6/);
  await page.getByRole("button", { name: "Увеличить число менеджеров" }).click();
  await expect(planner).toHaveAttribute("data-status", "balance");
  await expect(page.locator(".planner-metrics")).toContainText("+1");
  await page.getByRole("button", { name: "Выбрать 9 менеджеров в смене" }).click();
  await expect(planner).toHaveAttribute("data-status", "reserve");
  await expect(page.locator(".planner-metrics")).toContainText("76,2");
  await expect(page.locator(".planner-metrics")).toContainText("+15");
  await expect(page.locator(".staff-result")).toContainText("10 базовых + 2 в резерве = 12");
});

test("advanced parameters and reset keep staffing independent of shift size", async ({ page }) => {
  await page.goto("/#workforce");
  await page.getByText("Параметры расчёта", { exact: true }).click();
  await page.getByRole("button", { name: "6/1", exact: true }).click();
  await expect(page.locator(".staff-result")).toContainText("9 базовых + 2 в резерве = 11");
  await page.getByLabel("Полезных часов за смену").selectOption("8");
  await expect(page.locator(".staff-result")).toContainText("7 базовых + 2 в резерве = 9");
  await page.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(page.locator(".manager-count")).toHaveText("7");
  await expect(page.locator(".staff-result")).toContainText("10 базовых + 2 в резерве = 12");
  await expect(page.getByLabel("Полезных часов за смену")).toHaveValue("7");
});

test("copy recommendation succeeds and has a usable failure state", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#recommendation");
  await page.getByRole("button", { name: "Копировать рекомендацию" }).click();
  await expect(page.locator(".copy-status")).toHaveText("Текст готов к отправке команде.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("10 менеджеров");
  await page.reload();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("denied")) } }));
  await page.getByRole("button", { name: "Копировать рекомендацию" }).click();
  await expect(page.getByLabel("Рекомендация для ручного копирования")).toContainText("Запустить пилот");
});

test("accessibility at desktop and mobile with reduced motion", async ({ page }) => {
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByText("Параметры расчёта", { exact: true }).click();
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("all requested viewports have no page overflow and real screenshots", async ({ page }) => {
  const sizes = [[360,800],[390,844],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080],[2560,1440]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({ width,height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== "fixed").map(e => ({ tag:e.tagName, class:e.className })).slice(0,10));
    expect(overflow, `Overflow at ${width}×${height}`).toEqual([]);
    await page.screenshot({ path:path.join("docs/screenshots", `report-${width}x${height}.png`), fullPage:true });
  }
});

test("motion is interruptible and reduced motion disables capacity tween", async ({ page }) => {
  await page.goto("/#workforce");
  await expect(page.getByRole("button", {name: "Выбрать 9 менеджеров в смене"})).toBeEnabled();
  const measurements = await page.evaluate(async () => {
    const button = document.querySelector<HTMLButtonElement>('[aria-label="Выбрать 9 менеджеров в смене"]')!;
    const fill = document.querySelector<HTMLElement>(".capacity-fill")!;
    const scale = () => Number(getComputedStyle(fill).transform.match(/matrix\(([^,]+)/)?.[1] ?? 1);
    const before = scale(); button.click();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const during = scale();
    await new Promise(resolve => setTimeout(resolve, 240));
    return { before, during, after:scale() };
  });
  expect(measurements.after).toBeCloseTo(9 / 16, 3);
  expect(measurements.during).toBeGreaterThanOrEqual(measurements.before);
  expect(measurements.during).toBeLessThan(measurements.after);
  await page.emulateMedia({ reducedMotion:"reduce" });
  await expect(page.locator(".capacity-fill")).toHaveCSS("transition-duration", "0s");
});

test("webhook rejects unauthenticated writes with or without configured credentials", async ({ request }) => {
  const response = await request.post("/api/telegram", { data:{ update_id:1 } });
  expect([401, 503]).toContain(response.status());
  expect(await response.json()).toEqual({ error:response.status() === 401 ? "Unauthorized" : "Integration is not configured" });
});

test("changing motion preference while mounted updates numeric transitions immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion:"no-preference" });
  await page.goto("/#demand");
  await expect(page.getByRole("button", { name:"Август", exact:true })).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion:"reduce" });
  const firstFrame = await page.evaluate(async () => {
    [...document.querySelectorAll<HTMLButtonElement>(".demand-controls button")].find(e => e.textContent === "Июнь")!.click();
    await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll(".chart-metric .animated-number > [aria-hidden=true]")].map(e => e.textContent);
  });
  expect(firstFrame).toEqual(["92", "9"]);
});

test("numeric interpolation stays inside the observed endpoints in every sampled frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion:"no-preference" });
  await page.goto("/#demand");
  await page.getByRole("button", { name:"Август", exact:true }).click();
  const frames = await page.evaluate(async () => {
    const button = [...document.querySelectorAll<HTMLButtonElement>(".demand-controls button")].find(e => e.textContent === "Июнь")!;
    const visual = document.querySelector(".demand-chart.warm .animated-number > [aria-hidden=true]")!;
    const values: number[] = [];
    button.click();
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      values.push(Number(visual.textContent));
    }
    return values;
  });
  expect(Math.min(...frames)).toBeGreaterThanOrEqual(92);
  expect(Math.max(...frames)).toBeLessThanOrEqual(176);
  expect(frames.at(-1)).toBe(92);
});

test("keyboard and 200 percent layout equivalent remain usable", async ({ page }) => {
  // 720px CSS viewport approximates the layout width of a 1440px window at 200% native zoom.
  await page.setViewportSize({ width:720,height:450 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name:"Перейти к отчёту", exact:true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await page.getByRole("button", {name:"Разделы"}).click();
  await page.getByRole("link", { name:/05.*Команда/ }).click();
  await expect(page).toHaveURL(/#workforce$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("slider", { name:"Менеджеров в смене", exact:true }).focus();
  await page.keyboard.press("End");
  await expect(page.locator(".manager-count")).toHaveText("16");
  await page.keyboard.press("Home");
  await expect(page.locator(".manager-count")).toHaveText("1");
  await expect(page.getByRole("button", { name:"Уменьшить число менеджеров" })).toBeDisabled();
});
