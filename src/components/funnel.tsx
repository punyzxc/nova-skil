"use client";

import { useState } from "react";
import { Grid3X3, Waves } from "lucide-react";
import { source, type FunnelMode } from "@/data/novaskill";
import { metrics } from "@/lib/calculations";
import { formatNumber as n } from "@/lib/format";

const modes = [
  ["comparison", "Сравнение"],
  ["warm", "Тёплые"],
  ["hot", "Горячие"],
] as const;
const kinds = ["warm", "hot"] as const;
const names = { warm: "Тёплые контакты", hot: "Горячие заявки" };
const stageNames = { incoming: "Входящие", dialogue: "Диалог", order: "Заказ", paid: "Оплата" };

function Units({
  mode,
  step,
  onSelect,
}: {
  mode: FunnelMode;
  step: number;
  onSelect: (index: number) => void;
}) {
  const stage = source.funnel[step];
  return (
    <div className="unit-view">
      <div className="unit-stages" role="group" aria-label="Этап воронки">
        {source.funnel.map(({ id }, index) => (
          <button key={id} aria-pressed={step === index} onClick={() => onSelect(index)}>
            {stageNames[id]}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h3>{stage.label}</h3>
        <div className="unit-cohorts">
          {kinds
            .filter((kind) => mode === "comparison" || kind === mode)
            .map((kind) => (
              <div className={`unit-cohort ${kind}`} key={kind}>
                <span className="legend">{names[kind]}</span>
                <p>
                  <strong>{stage[kind]}</strong> из {source.funnel[0][kind]}
                </p>
                <svg viewBox="0 0 160 200" aria-hidden="true">
                  <defs>
                    <path id={`unit-${kind}`} d="M8 1a3 3 0 1 1 0 6a3 3 0 0 1 0-6M3 18v-6q0-4 5-4t5 4v6Z" />
                  </defs>
                  {Array.from({ length: source.funnel[0][kind] }, (_, i) => (
                    <g key={i} transform={`translate(${(i % 10) * 16} ${Math.floor(i / 10) * 20})`}>
                      <use
                        href={`#unit-${kind}`}
                        className={i < stage[kind] ? "unit-active" : undefined}
                        style={{ transitionDelay: `${Math.floor(i / 10) * 12}ms` }}
                      />
                    </g>
                  ))}
                </svg>
              </div>
            ))}
        </div>
      </div>
      <p className="note">
        Одна фигура — одно обращение. Цвет показывает, сколько из 100 дошло до выбранного этапа.
      </p>
    </div>
  );
}

// Four observations, 100 units per cohort. The connecting curves only join
// adjacent cross-sections. Both sides are symmetric around the same baseline.
function ribbon(kind: (typeof kinds)[number]) {
  const points = source.funnel.map((stage, i) => [i * 100 + 50, stage[kind] / 2]);
  const outline = (pairs: number[][], side: number) =>
    pairs
      .map(([x, r], i) => {
        const y = 50 + r * side;
        if (!i) return `L${x} ${y}`;
        const [px, pr] = pairs[i - 1];
        const mid = (px + x) / 2;
        return `C${mid} ${50 + pr * side} ${mid} ${y} ${x} ${y}`;
      })
      .join(" ");
  const end = points[points.length - 1][1];
  return `M0 0 ${outline(points, -1)} H400 V${50 + end} ${outline(points.slice().reverse(), 1)} H0 Z`;
}

export default function Funnel() {
  const [mode, setMode] = useState<FunnelMode>("comparison");
  const [units, setUnits] = useState(false);
  const [step, setStep] = useState(source.funnel.length - 1);
  return (
    <>
      <div className="funnel-controls">
        <div className="segmented unit-switch" role="group" aria-label="Вид диаграммы">
          <button aria-pressed={!units} onClick={() => setUnits(false)}>
            <Waves aria-hidden="true" size={18} /> Потоки
          </button>
          <button aria-pressed={units} onClick={() => setUnits(true)}>
            <Grid3X3 aria-hidden="true" size={17} /> Из 100
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Режим воронки">
          {modes.map(([id, title]) => (
            <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
              {title}
            </button>
          ))}
        </div>
      </div>
      {units && <Units mode={mode} step={step} onSelect={setStep} />}
      <div className={units ? "unit-flows-hidden" : undefined}>
        <div className="legend-row">
          {kinds.map((kind) => (
            <span
              aria-hidden={mode !== "comparison" && mode !== kind}
              className={`legend ${kind}`}
              key={kind}
            >
              {names[kind]}
            </span>
          ))}
        </div>
        <div className="funnel" data-mode={mode}>
          <div className="streams" aria-hidden="true">
            {kinds.map((kind) => (
              <div className={`stream ${kind}`} key={kind}>
                <svg viewBox="0 0 400 100" preserveAspectRatio="none">
                  <path d={ribbon(kind)} />
                  {source.funnel.map((stage, i) => (
                    <rect
                      key={stage.id}
                      x={i * 100 + 49.3}
                      width="1.4"
                      y={50 - stage[kind] / 2}
                      height={stage[kind]}
                    />
                  ))}
                </svg>
              </div>
            ))}
          </div>
          {source.funnel.map((stage) => (
            <div data-stage={stage.id} className="funnel-row" key={stage.id}>
              <h3>{stage.label}</h3>
              {kinds.map((kind) => {
                const hidden = mode !== "comparison" && mode !== kind;
                return (
                  <div
                    className={`funnel-series ${kind}${hidden ? " inactive" : ""}`}
                    key={kind}
                    aria-hidden={hidden}
                  >
                    <span className="sr-only">{names[kind]}</span>
                    <span className="funnel-value">{stage[kind]}%</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="insight">
        <strong className="insight-number">{n(metrics.paymentMultiplier, 2)}×</strong>
        <p>
          Конверсия в полную оплату у горячих заявок выше на {metrics.paymentPercentagePoints} п. п. Эту
          очередь стоит обрабатывать первой.
        </p>
        <p className="note">
          Сравниваем доли оплат за 14 дней. Разница в конверсии сама по себе не объясняет причины и не
          показывает выручку.
        </p>
      </div>
    </>
  );
}
