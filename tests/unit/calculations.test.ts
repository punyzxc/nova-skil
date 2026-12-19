import { describe, expect, it } from "vitest";
import { source } from "../../src/data/novaskill";
import { calculateWorkforce, conversionPercent, defaultWorkforce, growthPercent, metrics } from "../../src/lib/calculations";
import { formatNumber, pluralizeRu } from "../../src/lib/format";

describe("source and cohort metrics", () => {
  it("retains three observations and correct comparative denominators", () => {
    expect(source.months).toHaveLength(3);
    expect(metrics.warmGrowth).toBeCloseTo(91.3043478261);
    expect(metrics.hotGrowth).toBe(100);
    expect(metrics.launchMultiplier).toBeCloseTo(2.3863636364);
    expect(metrics.peakMultiplier).toBeCloseTo(3.9204545455);
    expect(metrics.hotPeakMultiplier).toBeCloseTo(4.7777777778);
    expect(metrics.warmPerHot).toBeCloseTo(9.7777777778);
  });
  it("compares full-payment rates within equally sized separate cohorts", () => {
    expect(conversionPercent(7, 100)).toBeCloseTo(7);
    expect(conversionPercent(43, 100)).toBe(43);
    expect(conversionPercent(18, 64)).toBe(28.125);
    expect(metrics.paymentMultiplier).toBeCloseTo(6.1428571429);
    expect(metrics.paymentPercentagePoints).toBe(36);
    expect(metrics.estimatedCurrentActivity).toBeCloseTo(57.04);
  });
  it("handles unchanged, falling, and zero-result populations", () => {
    expect(growthPercent(100, 100)).toBe(0);
    expect(growthPercent(100, 50)).toBe(-50);
    expect(growthPercent(100, 0)).toBe(-100);
    expect(conversionPercent(0, 100)).toBe(0);
  });
  it("rejects undefined growth, invalid cohorts and non-finite values", () => {
    for (const [from, to] of [[0, 1], [-1, 1], [1, -1], [Infinity, 1], [1, NaN]]) {
      expect(() => growthPercent(from, to)).toThrow(RangeError);
    }
    for (const [completed, incoming] of [[1, 0], [101, 100], [-1, 100], [NaN, 100]]) {
      expect(() => conversionPercent(completed, incoming)).toThrow(RangeError);
    }
  });
});

describe("workforce: integer daily coverage, not weekly hours alone", () => {
  it("requires seven in a shift, ten base staff and two reserve for 5/2", () => {
    expect(calculateWorkforce(defaultWorkforce)).toMatchObject({
      requiredShift: 7, weeklyShifts: 49, baseStaff: 10, recommendedStaff: 12, reserveStaff: 2,
      capacity: 49, balance: 1, status: "balance",
    });
    expect(calculateWorkforce(defaultWorkforce).utilization).toBeCloseTo(97.95918367);
  });
  it("distinguishes theoretical 8 staff from 9 for strict daily coverage at six shifts/week", () => {
    expect(calculateWorkforce({ ...defaultWorkforce, shiftsPerWeek: 6 })).toMatchObject({ theoreticalStaff: 8, baseStaff: 9 });
  });
  it("reports overload with six managers without capping utilization at 100%", () => {
    const result = calculateWorkforce({ ...defaultWorkforce, managers: 6 });
    expect(result).toMatchObject({ capacity: 42, balance: -6, loadPerManager: 8, status: "deficit", baseStaff: 10 });
    expect(result.utilization).toBeCloseTo(114.2857142857);
  });
  it("reports the actual shift reserve with nine managers", () => {
    const result = calculateWorkforce({ ...defaultWorkforce, managers: 9 });
    expect(result).toMatchObject({ capacity: 63, balance: 15, status: "reserve", baseStaff: 10 });
    expect(result.utilization).toBeCloseTo(76.1904761905);
    expect(result.loadPerManager).toBeCloseTo(5.3333333333);
  });
  it("keeps minimum staffing independent of selected actual shift size", () => {
    for (const managers of [1, 7, 15]) expect(calculateWorkforce({ ...defaultWorkforce, managers }).baseStaff).toBe(10);
  });
  it("supports zero work and exact capacity boundaries", () => {
    expect(calculateWorkforce({ ...defaultWorkforce, dailyHours: 0 })).toMatchObject({ utilization: 0, baseStaff: 0, recommendedStaff: 0 });
    expect(calculateWorkforce({ ...defaultWorkforce, dailyHours: 49 })).toMatchObject({ requiredShift: 7, balance: 0, status: "balance" });
    expect(calculateWorkforce({ ...defaultWorkforce, dailyHours: 49.01 })).toMatchObject({ requiredShift: 8, status: "deficit" });
  });
  it("rounds reserve upward without creating a floating-point extra employee", () => {
    expect(calculateWorkforce({ ...defaultWorkforce, reservePercent: 0 }).recommendedStaff).toBe(10);
    expect(calculateWorkforce({ ...defaultWorkforce, reservePercent: 1 }).recommendedStaff).toBe(11);
    expect(calculateWorkforce({ ...defaultWorkforce, dailyHours: 700, shiftsPerWeek: 7, reservePercent: 10 }).recommendedStaff).toBe(110);
  });
  it("rejects invalid dimensions and non-finite inputs", () => {
    const invalid = [
      { dailyHours: -1 }, { dailyHours: NaN }, { productiveHours: 0 }, { productiveHours: 25 },
      { managers: 0 }, { managers: 2.5 }, { managers: Infinity },
      { shiftsPerWeek: 0 }, { shiftsPerWeek: 8 }, { shiftsPerWeek: 5.5 },
      { reservePercent: -1 }, { reservePercent: 101 },
    ];
    for (const value of invalid) expect(() => calculateWorkforce({ ...defaultWorkforce, ...value })).toThrow(RangeError);
  });
});

describe("Russian display formatting", () => {
  it("declines staff counts including teen exceptions and larger teams", () => {
    const forms = ["сотрудник", "сотрудника", "сотрудников"] as const;
    for (const [count, expected] of [
      [0, "сотрудников"], [1, "сотрудник"], [2, "сотрудника"], [4, "сотрудника"],
      [5, "сотрудников"], [11, "сотрудников"], [12, "сотрудников"], [14, "сотрудников"],
      [21, "сотрудник"], [24, "сотрудника"], [111, "сотрудников"], [122, "сотрудника"],
    ] as const) expect(pluralizeRu(count, forms)).toBe(expected);
    for (const count of [-1, 1.5, Infinity]) expect(() => pluralizeRu(count, forms)).toThrow(RangeError);
  });
  it("rounds only for display, uses decimal commas and removes negative zero", () => {
    expect(formatNumber(metrics.warmGrowth, 1)).toBe("91,3");
    expect(formatNumber(57.04, 2)).toBe("57,04");
    expect(formatNumber(114.285714, 1)).toBe("114,3");
    expect(formatNumber(-0)).toBe("0");
    expect(formatNumber(12000).replace(/[\s\u00a0\u202f]/g, "")).toBe("12000");
  });
  it("rejects invalid display values and precision", () => {
    expect(() => formatNumber(Infinity)).toThrow(RangeError);
    expect(() => formatNumber(1, -1)).toThrow(RangeError);
    expect(() => formatNumber(1, 1.5)).toThrow(RangeError);
  });
  it("removes negative zero after Intl rounding while retaining visible negatives", () => {
    expect(formatNumber(-0.01, 1)).toBe("0");
    expect(formatNumber(-0.04, 1)).toBe("0");
    expect(formatNumber(-0.49)).toBe("0");
    expect(formatNumber(-0.05, 1)).toBe("-0,1");
    expect(formatNumber(-0.01, 2)).toBe("-0,01");
    expect(formatNumber(-1.25, 1)).toBe("-1,3");
  });
});
