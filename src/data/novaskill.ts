/** Synthetic employer-supplied observations. No intermediate observations are inferred. */
export const source = {
  period: "Июнь — август 2026",
  year: 2026,
  months: [
    { id: "june", label: "Июнь", warm: 92, hot: 9 },
    { id: "july", label: "Июль", warm: 127, hot: 14 },
    { id: "august", label: "Август", warm: 176, hot: 18 },
  ],
  launchAverage: 420,
  launchPeak: 690,
  hotPeak: 86,
  operations: {
    staff: 12,
    averageShift: 9.2,
    callAttempts: 96,
    messages: 118,
    phoneMinutes: 128,
    activeHours: 6.2,
    eveningPercent: 64,
    eveningStart: 18.5,
    eveningEnd: 22.5,
    peakDays: 2,
    departmentDays: 7,
    firstTouchMedianMinutes: 520,
    response15MinutesPercent: 6,
    response3WorkHoursPercent: 34,
    automatedFirstPercent: 65,
  },
  funnel: [
    { id: "incoming", label: "Входящие обращения", warm: 100, hot: 100 },
    { id: "dialogue", label: "Начали диалог", warm: 64, hot: 82 },
    { id: "order", label: "Оформили заказ или внесли деньги", warm: 18, hot: 61 },
    { id: "paid", label: "Полностью оплатили за 14 дней", warm: 7, hot: 43 },
  ],
  workforce: {
    dailyHours: 48,
    productiveHours: 7,
    managers: 7,
    shiftsPerWeek: 5,
    // Management assumption, not an observed or guaranteed peak-coverage rate.
    reservePercent: 20,
  },
} as const;

export type MonthId = (typeof source.months)[number]["id"];
export type FunnelMode = "comparison" | "warm" | "hot";
