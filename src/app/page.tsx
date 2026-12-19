import { ArrowDown, ArrowDownRight, ArrowUp, ExternalLink } from "lucide-react";
import { ScenarioProvider } from "@/components/scenario";
import { ScenarioDecision } from "@/components/scenario-results";
import Navigation from "@/components/navigation";
import DiagramMotion from "@/components/diagram-motion";
import CoverArt from "@/components/cover-art";
import Operations from "@/components/operations";
import Demand from "@/components/demand";
import Funnel from "@/components/funnel";
import Workforce from "@/components/workforce";
import CopyRecommendation from "@/components/copy-recommendation";
import { source } from "@/data/novaskill";
import { defaultWorkforce, metrics } from "@/lib/calculations";
import { formatNumber as n } from "@/lib/format";
import { reportBaseline } from "@/lib/report-content";

const { staffing, sixShiftStaffing, eveningWindowLabel, scheduleLabel, firstTouchLabel } = reportBaseline;
const op = source.operations;

function Cover() {
  return (
    <section id="overview" aria-labelledby="report-title" className="wrap">
      <div className="cover">
        <div className="period">
          <span />
          {source.period}
        </div>
        <h1 id="report-title" translate="no">
          Sales <span>/</span>
          <br />
          2026
        </h1>
        <CoverArt />
        <div className="intro">
          <h2>Анализ отдела продаж</h2>
          <p>
            Рекомендуем поэтапно перейти от подрядчика к своей команде. В смене нужны минимум{" "}
            <b>{staffing.requiredShift} менеджеров</b>. При графике {scheduleLabel} это{" "}
            <b>{staffing.baseStaff} человек</b> в штате и ещё <b>{staffing.reserveStaff} в резерве</b>.
          </p>
          <div className="actions">
            <a className="button" href="#demand">
              Изучить отчёт <ArrowDown size={19} aria-hidden="true" />
            </a>
            <a className="text-link" href="#recommendation">
              Показать рекомендацию <ArrowDownRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
      <div className="highlights">
        <div className="kpi">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            {source.months.map(({ warm }, i) => (
              <rect
                key={warm}
                x={4 + i * 20}
                y={60 - (warm * 54) / source.months[2].warm}
                width="15"
                height={(warm * 54) / source.months[2].warm}
                fill={["#a6c1ff", "#587aff", "#183bf4"][i]}
              />
            ))}
          </svg>
          <div>
            <strong>+{n(metrics.warmGrowth, 1)}%</strong>
            <p>Рост тёплых контактов с июня</p>
          </div>
        </div>
        <div className="kpi">
          <svg viewBox="0 0 64 64" fill="none" strokeWidth="12" aria-hidden="true">
            <circle cx="32" cy="32" r="24" stroke="#dce4ff" />
            <circle
              cx="32"
              cy="32"
              r="24"
              stroke="#2448ff"
              pathLength="100"
              strokeDasharray={`${op.eveningPercent} 100`}
              transform="rotate(-90 32 32)"
            />
          </svg>
          <div>
            <strong>{op.eveningPercent}%</strong>
            <p>Доля контактов с {eveningWindowLabel.replace("–", " до ")}</p>
          </div>
        </div>
        <div className="kpi">
          <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => (
              <path
                key={i}
                stroke="#2246ff"
                strokeWidth="2.6"
                transform={`rotate(${i * 10} 32 32)`}
                d="M32 2v10"
              />
            ))}
            <path d="M32 17v15l12 8" stroke="#2246ff" strokeWidth="3.5" />
          </svg>
          <div>
            <strong>{firstTouchLabel}</strong>
            <p>Медиана первого касания</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Recommendation() {
  const steps = [
    [
      "Запустить пилот",
      `Нанять ${staffing.baseStaff} менеджеров на график ${scheduleLabel}. Планировать от ${staffing.requiredShift} человек в смене и обеспечить работу с ${eveningWindowLabel.replace("–", " до ")}. Горячие заявки брать в работу первыми.`,
    ],
    [
      "Подготовить резерв",
      `Добавить ${staffing.reserveStaff} сотрудников на время отпусков и болезней. На пиковые дни запусков сохранить возможность привлекать подрядчика.`,
    ],
    [
      "Сравнить результаты",
      "При сопоставимом потоке сравнить время ответа, конверсию в оплату, нагрузку и затраты обеих команд. По итогам определить долю заявок для передачи.",
    ],
  ];
  return (
    <section id="recommendation" aria-labelledby="decision-title">
      <div className="wrap">
        <div className="chapter">06 / Решение</div>
        <div className="decision-title">
          <div>
            <h2 id="decision-title">Рекомендация по переходу</h2>
            <p>
              Начать с пилота собственного отдела. Поток почти удвоился, а за 15 минут ответ получают лишь{" "}
              {op.response15MinutesPercent}% обратившихся.
            </p>
          </div>
          <div className="staff-equation">
            <strong>
              {staffing.baseStaff} <span>+ {staffing.reserveStaff}</span>
            </strong>
            <div className="roster" aria-hidden="true">
              {Array.from({ length: staffing.recommendedStaff }, (_, i) => (
                <i key={i} className={i >= staffing.baseStaff ? "extra" : ""} />
              ))}
            </div>
            {staffing.recommendedStaff} человек с резервом {defaultWorkforce.reservePercent}%
          </div>
        </div>
        <ol className="roadmap">
          {steps.map(([title, text], i) => (
            <li key={title}>
              <span>0{i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <div className="decision-bottom">
          <CopyRecommendation />
          <p>
            Финансовый эффект пока неизвестен. Для оценки нужны расходы на штат, тарифы подрядчика и маржа
            программ.
          </p>
        </div>
        <ScenarioDecision />
      </div>
    </section>
  );
}

function Notes() {
  return (
    <footer className="wrap">
      <details id="methodology">
        <summary>Данные и методика расчёта</summary>
        <div className="methods">
          <div>
            <h3>Источник</h3>
            <p>
              Синтетические данные NovaSkill за июнь–август {source.year} года. Средние за день и конверсии
              рассчитаны отдельно для каждого типа обращений.
            </p>
            <a
              href="https://docs.google.com/document/d/16hpFsfGvCshvciyXi9YDTtH08Ld8LyjvkUxwPNRaM44/edit"
              target="_blank"
              rel="noreferrer"
            >
              Исходное задание <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
          <div>
            <h3>Ежедневное покрытие</h3>
            <p>
              Делим {defaultWorkforce.dailyHours} ч работы на {defaultWorkforce.productiveHours} ч за смену и
              округляем вверх. Получаем {staffing.requiredShift} человек в день и {staffing.weeklyShifts} смен
              в неделю. При шести сменах хватает {sixShiftStaffing.theoreticalStaff} сотрудников по сумме
              часов. Для целых смен нужны {sixShiftStaffing.baseStaff}.
            </p>
          </div>
          <div>
            <h3>Резерв</h3>
            <p>
              При {scheduleLabel} делим {staffing.weeklyShifts} смен на {defaultWorkforce.shiftsPerWeek} и
              округляем вверх до {staffing.baseStaff} сотрудников. Добавляем {defaultWorkforce.reservePercent}
              % к базе. Это управленческое допущение без гарантии покрытия пиков. Итоговая рекомендация
              опирается на исходные параметры.
            </p>
          </div>
        </div>
      </details>
      <div className="colophon">
        <b translate="no">NovaSkill</b>
        <span>Sales / {source.year}</span>
        <a href="#overview">
          К началу <ArrowUp size={16} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        Перейти к отчёту
      </a>
      <Navigation />
      <DiagramMotion />
      <main id="main">
        <Cover />
        <section id="demand" className="report-section wrap">
          <div className="chapter">02 / Динамика</div>
          <h2>Динамика входящих обращений</h2>
          <Demand />
        </section>
        <ScenarioProvider>
          <section id="operations" className="report-section">
            <div className="wrap">
              <div className="chapter">03 / Обработка</div>
              <h2>Организация и скорость обработки заявок</h2>
              <Operations />
            </div>
          </section>
          <section id="funnel" className="report-section wrap">
            <div className="chapter">04 / Конверсия</div>
            <h2>Конверсия по типам обращений</h2>
            <Funnel />
          </section>
          <section id="workforce" className="report-section">
            <div className="wrap">
              <div className="chapter">05 / Команда</div>
              <h2>Планирование отдела продаж</h2>
              <Workforce />
            </div>
          </section>
          <Recommendation />
        </ScenarioProvider>
      </main>
      <Notes />
    </>
  );
}
