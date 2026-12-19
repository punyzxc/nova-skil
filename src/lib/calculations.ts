import { source } from "../data/novaskill";

export interface WorkforceInput {
  dailyHours: number;
  productiveHours: number;
  managers: number;
  shiftsPerWeek: number;
  reservePercent: number;
}

export type WorkforceStatus = "deficit" | "balance" | "reserve";

export interface WorkforceResult {
  capacity: number;
  loadPerManager: number;
  utilization: number;
  balance: number;
  requiredShift: number;
  weeklyShifts: number;
  theoreticalStaff: number;
  baseStaff: number;
  recommendedStaff: number;
  reserveStaff: number;
  status: WorkforceStatus;
}

export const defaultWorkforce: Readonly<WorkforceInput> = source.workforce;

function finiteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name}: требуется конечное число`);
}

/** Growth is relative to the first argument; a zero denominator is undefined. */
export function growthPercent(from: number, to: number): number {
  finiteNumber(from, "from");
  finiteNumber(to, "to");
  if (from <= 0 || to < 0) throw new RangeError("Рост: исходное значение должно быть > 0, итоговое ≥ 0");
  return (to / from - 1) * 100;
}

/** Cohort-specific stage conversion. Never combines warm and hot populations. */
export function conversionPercent(completed: number, incoming: number): number {
  finiteNumber(completed, "completed");
  finiteNumber(incoming, "incoming");
  if (incoming <= 0 || completed < 0 || completed > incoming) {
    throw new RangeError("Конверсия: необходимо 0 ≤ результат ≤ входящие и входящие > 0");
  }
  return (completed / incoming) * 100;
}

/** Minimum integer daily shifts determine weekly staffing, independently of selected M. */
export function calculateWorkforce(input: WorkforceInput): WorkforceResult {
  for (const [name, value] of Object.entries(input)) finiteNumber(value, name);
  const { dailyHours, productiveHours, managers, shiftsPerWeek, reservePercent } = input;
  if (dailyHours < 0) throw new RangeError("dailyHours: требуется значение ≥ 0");
  if (productiveHours <= 0 || productiveHours > 24) throw new RangeError("productiveHours: допустимо (0, 24]");
  if (!Number.isSafeInteger(managers) || managers < 1) throw new RangeError("managers: требуется положительное целое число");
  if (!Number.isInteger(shiftsPerWeek) || shiftsPerWeek < 1 || shiftsPerWeek > 7) {
    throw new RangeError("shiftsPerWeek: требуется целое число от 1 до 7");
  }
  if (reservePercent < 0 || reservePercent > 100) throw new RangeError("reservePercent: допустимо [0, 100]");

  const capacity = managers * productiveHours;
  const requiredShift = Math.ceil(dailyHours / productiveHours);
  const weeklyShifts = requiredShift * source.operations.departmentDays;
  const baseStaff = Math.ceil(weeklyShifts / shiftsPerWeek);
  // Equivalent to ceil(baseStaff * (1 + R / 100)); this order avoids 100*1.1 -> 110.00000000000001.
  const reserveStaff = Math.ceil((baseStaff * reservePercent) / 100);

  const result = {
    capacity,
    loadPerManager: dailyHours / managers,
    utilization: (dailyHours / capacity) * 100,
    balance: capacity - dailyHours,
    requiredShift,
    weeklyShifts,
    theoreticalStaff: Math.ceil((dailyHours * source.operations.departmentDays) / (productiveHours * shiftsPerWeek)),
    baseStaff,
    recommendedStaff: baseStaff + reserveStaff,
    reserveStaff,
    status: managers < requiredShift ? "deficit" : managers === requiredShift ? "balance" : "reserve",
  } satisfies WorkforceResult;
  if (Object.values(result).some((value) => typeof value === "number" && !Number.isFinite(value))) {
    throw new RangeError("Сценарий превышает поддерживаемую числовую точность");
  }
  return result;
}

const firstMonth = source.months[0];
const latestMonth = source.months[source.months.length - 1];
const payment = source.funnel[source.funnel.length - 1];

export const metrics = {
  warmGrowth: growthPercent(firstMonth.warm, latestMonth.warm),
  hotGrowth: growthPercent(firstMonth.hot, latestMonth.hot),
  launchMultiplier: source.launchAverage / latestMonth.warm,
  peakMultiplier: source.launchPeak / latestMonth.warm,
  hotPeakMultiplier: source.hotPeak / latestMonth.hot,
  paymentMultiplier: payment.hot / payment.warm,
  paymentPercentagePoints: payment.hot - payment.warm,
  // Product of means; not a directly measured daily total or useful work capacity.
  estimatedCurrentActivity: source.operations.averageShift * source.operations.activeHours,
  warmPerHot: latestMonth.warm / latestMonth.hot,
} as const;
