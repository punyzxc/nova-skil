"use client";

import {
  createContext,
  use,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  calculateScenario,
  defaultScenario,
  normalizeScenario,
  readScenario,
  scenarioUrl,
  type ScenarioInput,
} from "@/lib/scenario";

type ScenarioContextValue = ReturnType<typeof calculateScenario> & {
  ready: boolean;
  input: ScenarioInput;
  setInput: Dispatch<SetStateAction<ScenarioInput>>;
};

const ScenarioContext = createContext<ScenarioContextValue | null>(null);

export function useScenario() {
  const context = use(ScenarioContext);
  if (!context) throw new Error("Missing ScenarioProvider");
  return context;
}

export function ScenarioProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ScenarioInput | null>(null);
  const input = draft ?? defaultScenario;

  useEffect(() => {
    function restore() {
      setDraft(readScenario(window.location.search));
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(() => {
    if (!draft) return;
    const current = new URL(window.location.href);
    const next = scenarioUrl(current, draft);
    if (next.search !== current.search) window.history.replaceState(null, "", next);
  }, [draft]);

  const setInput: ScenarioContextValue["setInput"] = (change) => {
    setDraft((previous) =>
      normalizeScenario(typeof change === "function" ? change(previous ?? defaultScenario) : change),
    );
  };

  return (
    <ScenarioContext value={{ ready: draft !== null, input, setInput, ...calculateScenario(input) }}>
      {children}
    </ScenarioContext>
  );
}
