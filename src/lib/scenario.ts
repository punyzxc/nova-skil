import { calculateWorkforce, defaultWorkforce, type WorkforceInput } from "./calculations";

export interface ScenarioInput extends WorkforceInput {
  eveningManagers: number;
}

// The evening allocation is an editable assumption, not a CRM observation.
export const defaultScenario: Readonly<ScenarioInput> = { ...defaultWorkforce, eveningManagers: 4 };

export const presets = [
  { label: "Базовый", input: defaultScenario },
  { label: "Шесть смен", input: { ...defaultScenario, shiftsPerWeek: 6 } },
  { label: "Усиленный", input: { ...defaultScenario, managers: 9, eveningManagers: 6, dailyHours: 60 } },
] as const;

const limits = {
  managers: [1, 16, 1],
  dailyHours: [24, 120, 1],
  productiveHours: [6, 8, 1],
  shiftsPerWeek: [5, 6, 1],
  reservePercent: [0, 40, 5],
  eveningManagers: [0, 16, 1],
} satisfies Record<keyof ScenarioInput, [number, number, number]>;

const keys = Object.keys(limits) as (keyof ScenarioInput)[];

export function normalizeScenario(candidate: ScenarioInput): ScenarioInput {
  const input = { ...defaultScenario };
  for (const key of keys) {
    const value = candidate[key];
    const [min, max, step] = limits[key];
    if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0) {
      input[key] = value;
    }
  }
  input.eveningManagers = Math.min(input.eveningManagers, input.managers);
  return input;
}

export function readScenario(query: string): ScenarioInput {
  const params = new URLSearchParams(query);
  const input = { ...defaultScenario };
  for (const key of keys) {
    const raw = params.get(key);
    if (raw && /^\d{1,3}$/.test(raw)) input[key] = Number(raw);
  }
  return normalizeScenario(input);
}

export function scenarioUrl(url: URL, input: ScenarioInput): URL {
  const next = new URL(url.href);
  for (const key of keys) {
    if (input[key] === defaultScenario[key]) next.searchParams.delete(key);
    else next.searchParams.set(key, String(input[key]));
  }
  return next;
}

export function calculateScenario(input: ScenarioInput) {
  const minimum = calculateWorkforce(input);
  // Reuse the same weekly coverage and reserve rules for the selected shift.
  // These hours describe the roster to fill, not the actual demand.
  const selected = calculateWorkforce({ ...input, dailyHours: minimum.capacity });
  return { minimum, selected };
}
