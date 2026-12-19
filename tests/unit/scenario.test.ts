import { describe, expect, it } from "vitest";
import {
  calculateScenario,
  defaultScenario,
  normalizeScenario,
  presets,
  readScenario,
  scenarioUrl,
} from "../../src/lib/scenario";

describe("Scenario coverage and sharable URL", () => {
  it.each([
    [6, 42, -6, 9, 2, 11],
    [7, 49, 1, 10, 2, 12],
    [9, 63, 15, 13, 3, 16],
  ])(
    "separates minimum from the selected %i-person roster",
    (managers, capacity, balance, baseStaff, reserveStaff, recommendedStaff) => {
      const { minimum, selected } = calculateScenario({ ...defaultScenario, managers });
      expect(minimum).toMatchObject({
        capacity,
        balance,
        requiredShift: 7,
        baseStaff: 10,
        reserveStaff: 2,
        recommendedStaff: 12,
      });
      expect(selected).toMatchObject({
        requiredShift: managers,
        weeklyShifts: managers * 7,
        baseStaff,
        reserveStaff,
        recommendedStaff,
      });
    },
  );
  it("distinguishes six-day coverage by total hours and by whole shifts", () => {
    const { minimum, selected } = calculateScenario({ ...defaultScenario, shiftsPerWeek: 6, managers: 9 });
    expect(minimum).toMatchObject({ theoreticalStaff: 8, baseStaff: 9 });
    expect(selected).toMatchObject({ baseStaff: 11, reserveStaff: 3, recommendedStaff: 14 });
  });
  it("calculates both rosters for needs beyond the slider limit", () => {
    const { minimum, selected } = calculateScenario({
      ...defaultScenario,
      productiveHours: 6,
      dailyHours: 120,
      managers: 16,
      reservePercent: 40,
    });
    expect(minimum).toMatchObject({
      requiredShift: 20,
      baseStaff: 28,
      recommendedStaff: 40,
      status: "deficit",
    });
    expect(selected).toMatchObject({ requiredShift: 16, baseStaff: 23, recommendedStaff: 33 });
  });
  it("limits the evening subset when the user reduces the team", () => {
    expect(normalizeScenario({ ...defaultScenario, managers: 2 }).eveningManagers).toBe(2);
    expect(readScenario("?managers=3&eveningManagers=0").eveningManagers).toBe(0);
  });
  it("rejects invalid query parameters without losing valid ones", () => {
    expect(
      readScenario(
        "?managers=-5&productiveHours=1e1&reservePercent=17&shiftsPerWeek=&dailyHours=36&eveningManagers=NaN",
      ),
    ).toEqual({ ...defaultScenario, dailyHours: 36 });
  });
  it("preserves unrelated parameters and anchors across all presets and reset", () => {
    const original = new URL("https://example.com/?from=report#workforce");
    for (const { input } of presets) {
      const link = scenarioUrl(original, input);
      expect(readScenario(link.search)).toEqual(input);
      expect(link.hash).toBe("#workforce");
      expect(scenarioUrl(link, defaultScenario).href).toBe(original.href);
    }
  });
});
