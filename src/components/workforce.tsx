"use client";

import { calculateScenario, defaultScenario, presets, type ScenarioInput } from "@/lib/scenario";
import { useScenario } from "./scenario";
import { source } from "@/data/novaskill";
import { calculateWorkforce, type WorkforceInput, type WorkforceStatus } from "@/lib/calculations";
import { formatNumber, pluralizeRu } from "@/lib/format";
import Team from "./team";
import AnimatedNumber from "./animated-number";

const statusLabels: Record<WorkforceStatus, string> = {
  deficit: "Дефицит",
  balance: "Баланс",
  reserve: "Резерв",
};

export default function Workforce() {
  const { ready, input: parameters, setInput: setParameters, minimum: result, selected } = useScenario();
  const alternate = calculateScenario({
    ...parameters,
    shiftsPerWeek: parameters.shiftsPerWeek === 5 ? 6 : 5,
  });
  const chartMaximum = Math.max(16 * parameters.productiveHours, parameters.dailyHours);
  const scenarios = [6, 7, 9];

  function changeParameter(key: keyof WorkforceInput, value: number) {
    setParameters((previous) => ({ ...previous, [key]: value }));
  }

  function stepManagers(change: number) {
    setParameters((previous) => ({
      ...previous,
      managers: Math.min(16, Math.max(1, previous.managers + change)),
    }));
  }

  return (
    <fieldset
      disabled={!ready}
      aria-label="Параметры смены и штат"
      className="planner"
      data-status={result.status}
    >
      <div className="planner-main">
        <div className="planner-topline">
          <h3>Состав смены</h3>
          <button type="button" className="text-button" onClick={() => setParameters(defaultScenario)}>
            Сбросить
          </button>
        </div>
        <div className="segmented shift-presets" role="group" aria-label="Готовые сценарии">
          {presets.map(({ label, input }) => (
            <button
              key={label}
              type="button"
              aria-pressed={Object.entries(input).every(
                ([key, value]) => parameters[key as keyof ScenarioInput] === value,
              )}
              onClick={() => setParameters(input)}
            >
              {label}
            </button>
          ))}
        </div>
        <Team count={parameters.managers} minimum={result.requiredShift} />

        <div className="planner-control">
          <label htmlFor="shift-managers">Менеджеров в смене</label>
          <div className="manager-stepper">
            <button
              type="button"
              className="step-button"
              aria-label="Уменьшить число менеджеров"
              disabled={parameters.managers === 1}
              onClick={() => stepManagers(-1)}
            >
              −
            </button>
            <output className="manager-count" htmlFor="shift-managers">
              {parameters.managers}
            </output>
            <button
              type="button"
              className="step-button"
              aria-label="Увеличить число менеджеров"
              disabled={parameters.managers === 16}
              onClick={() => stepManagers(1)}
            >
              +
            </button>
          </div>
        </div>
        <input
          id="shift-managers"
          className="range-input"
          type="range"
          min={1}
          max={16}
          step={1}
          value={parameters.managers}
          onChange={(event) => changeParameter("managers", Number(event.target.value))}
          aria-describedby="shift-managers-help"
        />

        <p className="note" id="shift-managers-help">
          Для {parameters.dailyHours} ч работы требуется {result.requiredShift} чел. в смене по{" "}
          {parameters.productiveHours} полезных часов.
        </p>

        <div className={`status-line ${result.status}`} aria-live="polite" aria-atomic="true">
          <span className="status-dot" aria-hidden="true" />
          <strong>{statusLabels[result.status]}</strong>
          <span>
            {result.status === "deficit"
              ? `Не хватает ${formatNumber(-result.balance, 1)} ч в день`
              : result.status === "balance"
                ? result.balance
                  ? `Запас времени — ${result.balance} ч в день`
                  : "Мощность равна нагрузке"
                : `${formatNumber(result.balance, 1)} ч свободной мощности`}
          </span>
        </div>

        <div
          className="capacity-chart"
          role="img"
          aria-label={`Мощность смены ${formatNumber(result.capacity, 1)} часов, необходимая работа ${formatNumber(parameters.dailyHours, 1)} часов. Загрузка ${formatNumber(result.utilization, 1)} процента.`}
        >
          <div className="capacity-labels" aria-hidden="true">
            <span>
              Мощность <strong>{formatNumber(result.capacity, 1)} ч</strong>
            </span>
            <span>
              Нужно <strong>{formatNumber(parameters.dailyHours, 1)} ч</strong>
            </span>
          </div>
          <div className="capacity-track" aria-hidden="true">
            <div
              className="capacity-fill"
              style={{ width: "100%", transform: `scaleX(${result.capacity / chartMaximum})` }}
            />
            <span
              className="capacity-marker"
              style={{ left: `${(parameters.dailyHours / chartMaximum) * 100}%` }}
            />
          </div>
          <div className="capacity-labels" aria-hidden="true">
            <span>0 ч</span>
            <span>{formatNumber(chartMaximum)} ч</span>
          </div>
        </div>

        <div className="planner-metrics">
          <div className="planner-metric">
            <span>На менеджера</span>
            <strong>
              <AnimatedNumber value={result.loadPerManager} digits={1} /> <small>ч</small>
            </strong>
          </div>
          <div className="planner-metric">
            <span>Загрузка</span>
            <strong>
              <AnimatedNumber value={result.utilization} digits={1} />
              <small>%</small>
            </strong>
          </div>
          <div className="planner-metric">
            <span>Баланс часов</span>
            <strong>
              <AnimatedNumber value={result.balance} digits={1} signed /> <small>ч</small>
            </strong>
          </div>
        </div>

        <details className="advanced-settings">
          <summary>Параметры расчёта</summary>
          <div className="advanced-grid">
            <div className="field">
              <label htmlFor="productive-hours">Полезных часов за смену</label>
              <select
                id="productive-hours"
                value={parameters.productiveHours}
                onChange={(event) => changeParameter("productiveHours", Number(event.target.value))}
              >
                {[6, 7, 8].map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} часов
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="daily-work">Нужная работа: {parameters.dailyHours} ч / день</label>
              <input
                id="daily-work"
                className="range-input"
                type="range"
                min={24}
                max={120}
                step={1}
                value={parameters.dailyHours}
                onChange={(event) => changeParameter("dailyHours", Number(event.target.value))}
              />
              <span className="note">
                Исходная оценка — {source.workforce.dailyHours} ч. Изменяйте нагрузку для сравнения сценариев.
              </span>
            </div>
            <div className="field">
              <label htmlFor="staff-reserve">Резерв к штату: {parameters.reservePercent}%</label>
              <input
                id="staff-reserve"
                className="range-input"
                type="range"
                min={0}
                max={40}
                step={5}
                value={parameters.reservePercent}
                onChange={(event) => changeParameter("reservePercent", Number(event.target.value))}
              />
              <span className="note">
                Добавляем процент к базовому штату и округляем число сотрудников вверх.
              </span>
            </div>
          </div>
        </details>
      </div>

      <aside className="planner-aside" aria-label="Расчёт штата и сценарии">
        <h3>Штат для работы без выходных</h3>
        <div className="schedule">
          <span id="schedule-label">График сотрудника</span>
          <div className="segmented schedule-switch" role="group" aria-labelledby="schedule-label">
            {[5, 6].map((shifts) => (
              <button
                type="button"
                key={shifts}
                className={parameters.shiftsPerWeek === shifts ? "active" : ""}
                aria-pressed={parameters.shiftsPerWeek === shifts}
                onClick={() => changeParameter("shiftsPerWeek", shifts)}
              >
                {shifts === 5 ? "5/2" : "6/1"}
              </button>
            ))}
          </div>
        </div>

        <div className="staff-comparison" aria-live="polite" aria-atomic="true">
          {[
            { name: "Минимум", className: "staff-result", staff: result },
            { name: "Выбрано", className: "selected-staff", staff: selected },
          ].map(({ name, className, staff }) => (
            <div className={className} key={name}>
              <span>
                {name} · {staff.requiredShift} в смене
              </span>
              <strong aria-hidden="true">
                <AnimatedNumber value={staff.recommendedStaff} />
              </strong>
              <p>
                {staff.baseStaff} базовых + {staff.reserveStaff} в резерве = {staff.recommendedStaff}{" "}
                {pluralizeRu(staff.recommendedStaff, ["сотрудник", "сотрудника", "сотрудников"])}
              </p>
            </div>
          ))}
        </div>
        <p className="note staff-basis">
          {result.status === "deficit"
            ? "Выбранная смена не закрывает нагрузку даже при полном штате по графику."
            : `Для выбранного состава нужно ${parameters.managers} × ${source.operations.departmentDays} = ${selected.weeklyShifts} чел.-смен в неделю.`}{" "}
          {parameters.shiftsPerWeek === 6 &&
            `По сумме часов достаточно ${result.theoreticalStaff} чел. Для целых смен нужны минимум ${result.baseStaff}.`}
        </p>
        <p className="alternative-schedule">
          При графике {parameters.shiftsPerWeek === 5 ? "6/1" : "5/2"} с тем же резервом —{" "}
          {alternate.minimum.recommendedStaff} чел. для минимума и {alternate.selected.recommendedStaff} для
          выбранной смены.
        </p>
        <div className="table-scroll">
          <table className="scenario-table">
            <caption>Сравните смены</caption>
            <thead>
              <tr>
                <th scope="col">В смене</th>
                <th scope="col">Мощность</th>
                <th scope="col">На чел.</th>
                <th scope="col">Статус</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((managers) => {
                const scenario = calculateWorkforce({ ...parameters, managers });
                return (
                  <tr key={managers} className={managers === parameters.managers ? "scenario-selected" : ""}>
                    <th scope="row">
                      <button
                        type="button"
                        className="text-button"
                        aria-label={`Выбрать ${managers} ${pluralizeRu(managers, ["менеджера", "менеджеров", "менеджеров"])} в смене`}
                        aria-pressed={managers === parameters.managers}
                        onClick={() => changeParameter("managers", managers)}
                      >
                        {managers}
                      </button>
                    </th>
                    <td>{formatNumber(scenario.capacity, 1)} ч</td>
                    <td>{formatNumber(scenario.loadPerManager, 1)} ч</td>
                    <td data-status={scenario.status}>{statusLabels[scenario.status]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">
          Кадровый резерв {parameters.reservePercent}% на отпуска и болезни — допущение. Он не добавляет часов
          в текущую смену.
        </p>
      </aside>
    </fieldset>
  );
}
