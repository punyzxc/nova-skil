"use client";

import { useState } from "react";
import { source } from "@/data/novaskill";
import { growthPercent, metrics } from "@/lib/calculations";
import { formatNumber as n } from "@/lib/format";
import AnimatedNumber from "./animated-number";

const series = ["warm", "hot"] as const;
const peaks = [
  ["Август", source.months[2].warm, 1],
  ["Живой запуск", source.launchAverage, metrics.launchMultiplier],
  ["Максимум", source.launchPeak, metrics.peakMultiplier],
] as const;

export default function Demand() {
  const [active, setActive] = useState(2);
  const month = source.months[active];
  return (
    <>
      <div className="demand-layout">
        <div className="demand-controls">
          <h3>Среднее за день</h3>
          <div className="segmented" role="group" aria-label="Месяц для ключевых показателей">
            {source.months.map(({ id, label }, i) => (
              <button key={id} aria-pressed={active === i} onClick={() => setActive(i)}>
                {label}
              </button>
            ))}
          </div>
          <div className="month-values" aria-live="polite">
            {series.map((kind) => (
              <div className={`demand-chart ${kind}`} key={kind}>
                <span className="legend">{kind === "warm" ? "Тёплые контакты" : "Горячие заявки"}</span>
                <div className="chart-metric">
                  <AnimatedNumber value={month[kind]} />
                </div>
                <p>
                  {active
                    ? `+${n(growthPercent(source.months[0][kind], month[kind]), 1)}% к июню`
                    : "Базовый месяц"}
                </p>
              </div>
            ))}
          </div>
          <p className="note">
            В августе на одну горячую заявку приходилось около {n(metrics.warmPerHot, 1)} тёплого контакта.
          </p>
        </div>
        <div className="columns">
          {source.months.map((item, i) => (
            <button
              className="month-column"
              key={item.id}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              aria-label={`${item.label}, тёплых контактов ${item.warm}, горячих заявок ${item.hot} за день`}
            >
              <svg viewBox="0 0 150 236" className="chart-svg" aria-hidden="true">
                {series.map((kind, j) => {
                  const x = j ? 84 : 21;
                  const height = item[kind] * 1.1;
                  const fold = Math.min(7, height * 0.22);
                  return (
                    <g key={kind} className={kind}>
                      <rect x={x} width="56" y={230 - height} height={height} />
                      <path d={`M${x} ${230 - height}h56l-9 ${fold}h-47z`} className="lid" />
                      <path
                        d={`M${x + 47} ${230 - height + fold}l9 ${-fold}v${height}h-9z`}
                        className="side"
                      />
                      <text x={x + 26} y={211 - height} textAnchor="middle">
                        {item[kind]}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="peaks">
        <div>
          <h3>Дни живых запусков</h3>
          <p className="note">Новые контакты за день относительно среднего тёплого потока в августе.</p>
        </div>
        <div>
          {peaks.map(([label, value, ratio]) => (
            <div className="peak-row" key={label}>
              {label}
              <div aria-hidden="true">
                <i style={{ width: `${(value / source.launchPeak) * 100}%` }} />
              </div>
              <b>{value}</b>
              <span>{n(ratio, 2)}×</span>
            </div>
          ))}
        </div>
        <p>
          Пик горячих заявок <b>{source.hotPeak}</b> за день, в {n(metrics.hotPeakMultiplier, 2)} раза выше
          среднего за август.
        </p>
      </div>
    </>
  );
}
