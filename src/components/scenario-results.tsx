"use client";

import { useState } from "react";
import { Copy, Link2, Minus, Plus } from "lucide-react";
import { source } from "@/data/novaskill";
import { formatNumber as n } from "@/lib/format";
import { reportBaseline } from "@/lib/report-content";
import { scenarioUrl } from "@/lib/scenario";
import { useScenario } from "./scenario";
import AnimatedNumber from "./animated-number";

const duration = source.operations.eveningEnd - source.operations.eveningStart;
const { eveningWindowLabel } = reportBaseline;

export function Evening() {
  const {
    ready,
    input: { eveningManagers: count, managers },
    setInput,
  } = useScenario();
  const change = (value: number) => setInput((prev) => ({ ...prev, eveningManagers: value }));
  return (
    <fieldset disabled={!ready} className="evening" aria-label="Покрытие вечернего окна">
      <div className="evening-head">
        <label htmlFor="evening-count">Вечером в смене</label>
        <div className="evening-step">
          <button aria-label="Уменьшить вечернюю смену" disabled={!count} onClick={() => change(count - 1)}>
            <Minus size={18} />
          </button>
          <output htmlFor="evening-count">
            {count} из {managers}
          </output>
          <button
            aria-label="Увеличить вечернюю смену"
            disabled={count === managers}
            onClick={() => change(count + 1)}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>
      <div className="evening-seats">
        {Array.from({ length: managers }, (_, i) => (
          <i key={i} className={i < count ? "on" : ""} aria-hidden="true" />
        ))}
        <input
          id="evening-count"
          type="range"
          min="0"
          max={managers}
          value={count}
          onChange={(e) => change(Number(e.target.value))}
          aria-describedby="evening-help"
        />
      </div>
      <p className="evening-result">
        До{" "}
        <b>
          <AnimatedNumber value={count * duration} /> чел.-ч
        </b>{" "}
        за {duration} часа
      </p>
      <p className="note" id="evening-help">
        Допущение модели — каждый работает с {eveningWindowLabel.replace("–", " до ")} без перерыва. Эти часы
        уже входят в смену.
      </p>
    </fieldset>
  );
}

function ScenarioActions({ text }: { text: string }) {
  const { input } = useScenario();
  const [feedback, setFeedback] = useState("");
  const [manual, setManual] = useState("");
  async function copy(link: boolean) {
    const url = scenarioUrl(new URL(location.href), input);
    url.hash = "workforce";
    const value = link ? url.toString() : text;
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(link ? "Ссылка скопирована" : "Сценарий скопирован");
      setManual("");
    } catch {
      setManual(value);
      setFeedback("Выделите и скопируйте текст вручную.");
    }
  }
  return (
    <div className="scenario-actions">
      <button onClick={() => copy(false)}>
        <Copy size={17} aria-hidden="true" />
        Копировать сценарий
      </button>
      <button onClick={() => copy(true)}>
        <Link2 size={18} aria-hidden="true" />
        Скопировать ссылку
      </button>
      <span role="status">{feedback}</span>
      {manual && (
        <textarea
          readOnly
          rows={4}
          aria-label="Сценарий для ручного копирования"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}

export function ScenarioDecision() {
  const { input, minimum, selected } = useScenario();
  const { managers, productiveHours, dailyHours, eveningManagers, shiftsPerWeek, reservePercent } = input;
  const schedule = `${shiftsPerWeek}/${source.operations.departmentDays - shiftsPerWeek}`;
  const shortage = minimum.balance < 0;
  const summary = shortage
    ? `Не хватает ${n(-minimum.balance, 1)} ч в день. Увеличьте смену до ${minimum.requiredShift} чел. или пересмотрите нагрузку.`
    : minimum.balance === 0
      ? "Смена покрывает нагрузку без запаса времени."
      : `Мощности достаточно. Запас — ${n(minimum.balance, 1)} ч в день.`;
  const team = `Для выбранного состава при ${schedule} в штате нужно ${selected.baseStaff} чел. и ещё ${selected.reserveStaff} в резерве (${reservePercent}%). Для минимальной смены с тем же резервом — ${minimum.recommendedStaff} чел.`;
  const windowText = eveningManagers
    ? `Вечером работают ${eveningManagers} из ${managers} чел. Это до ${duration * eveningManagers} чел.-ч за ${duration} часа. Расписание и скорость ответа нужно проверить на пилоте.`
    : `Окно ${eveningWindowLabel} остаётся без менеджеров. Перенесите часть смены на вечер.`;
  const conditions = `${managers} чел. × ${productiveHours} ч = ${minimum.capacity} ч при нагрузке ${dailyHours} ч в день.`;
  const text = `NovaSkill — модель смены. ${conditions} ${summary} ${team} Итого для выбранной смены — ${selected.recommendedStaff} чел. ${windowText}`;
  return (
    <div className="scenario-decision">
      <div>
        <h3>Ваш сценарий</h3>
        <strong>
          <AnimatedNumber value={selected.recommendedStaff} /> чел.
        </strong>
        <p>Штат с резервом при {schedule}</p>
      </div>
      <div>
        <p>
          <b>{summary}</b> {conditions}
        </p>
        <p>{team}</p>
        <p>{windowText}</p>
        <ScenarioActions text={text} key={text} />
      </div>
    </div>
  );
}
