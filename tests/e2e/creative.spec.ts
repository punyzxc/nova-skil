import { test, expect } from "@playwright/test";

test("daily dial marks the four-hour interval, independently of its share", async ({ page }) => {
  await page.goto("/#operations");
  await expect(page.locator(".dial-number")).toHaveText("64%");
  const arc = page.locator(".dial circle[pathLength]");
  await expect(arc).toHaveAttribute("pathLength", "24");
  await expect(arc).toHaveAttribute("stroke-dasharray", "4 24");
  await expect(arc).toHaveAttribute("transform", "rotate(187.5 200 200)");
});

test("folded cover settles, tracks a pointer and stops with reduced motion", async ({ page }) => {
  await page.goto("/");
  const fan = page.locator(".sheet").last();
  await expect(fan).toHaveCSS("transform", "none");
  const sun = page.locator(".sun");
  const box = (await sun.boundingBox())!;
  await page.mouse.move(box.x + 12, box.y + 30);
  await expect.poll(async () => (await sun.boundingBox())!.x).toBeLessThan(box.x - 2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await sun.boundingBox())!.x).toBeCloseTo(box.x, 0);
  await expect(fan).toHaveCSS("animation-name", "none");
});

test("shift seats track staffing while schedule recalculates the baseline independently", async ({
  page,
}) => {
  await page.goto("/#workforce");
  await page.getByRole("button", { name: "Выбрать 6 менеджеров в смене" }).click();
  await expect(page.locator(".team .working")).toHaveCount(6);
  await expect(page.locator(".team .missing")).toHaveCount(1);
  await page.getByRole("button", { name: "Выбрать 9 менеджеров в смене" }).click();
  await expect(page.locator(".team .working")).toHaveCount(7);
  await expect(page.locator(".team .spare")).toHaveCount(2);
  await page.getByRole("button", { name: "6/1", exact: true }).click();
  await expect(page.locator(".planner-aside")).toContainText("По сумме часов достаточно 8 чел.");
  await expect(page.locator(".staff-result")).toContainText("9 базовых");
  await expect(page.locator(".manager-count")).toHaveText("9");
});

test("mobile chapter menu closes on Escape and follows the selected chapter", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Разделы" });
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await page.getByRole("link", { name: "04 Конверсия" }).click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#funnel h2")).toBeInViewport();
  await expect(page.locator('a[href="#funnel"]')).toHaveAttribute("aria-current", "location");
});

test("360px cover keeps both actions on one line during font loading", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const height = () => page.locator(".actions").evaluate((el) => el.getBoundingClientRect().height);
  const finalHeight = await height();
  expect(finalHeight).toBeLessThan(60);
  await page.addStyleTag({ content: "body { font-family: Arial, sans-serif }" });
  expect(await height()).toBe(finalHeight);
});
