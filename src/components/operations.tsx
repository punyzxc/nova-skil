import {Evening} from "./scenario-results";
import { source } from "@/data/novaskill";
import { formatNumber as n } from "@/lib/format";
import { reportBaseline } from "@/lib/report-content";
import { metrics } from "@/lib/calculations";

const op = source.operations;
const { eveningWindowLabel, firstTouchLabel } = reportBaseline;

function Dial() {
  return (
    <svg
      className="dial"
      viewBox="0 0 400 400"
      role="img"
      aria-label={`${op.eveningPercent}% контактов за ${op.eveningEnd - op.eveningStart} часа с ${eveningWindowLabel.replace("–", " до ")}`}
    >
      <circle cx="200" cy="200" r="153" stroke="#364155" strokeWidth="28" fill="none" />
      <circle
        cx="200"
        cy="200"
        r="153"
        stroke="#ff6536"
        strokeWidth="28"
        fill="none"
        pathLength="24"
        strokeDasharray={`${op.eveningEnd - op.eveningStart} 24`}
        transform={`rotate(${op.eveningStart * 15 - 90} 200 200)`}
      />
      {Array.from({ length: 96 }, (_, i) => (
        <path
          key={i}
          d={i % 4 === 0 ? "M200 34v26" : "M200 34v12"}
          stroke="#101829"
          strokeWidth={i % 4 ? 1.5 : 2.5}
          transform={`rotate(${i * 3.75} 200 200)`}
        />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <text
          key={i}
          x={(200 + 184 * Math.sin((i * Math.PI) / 6)).toFixed(2)}
          y={(205 - 184 * Math.cos((i * Math.PI) / 6)).toFixed(2)}
        >
          {String(i * 2).padStart(2, "0")}
        </text>
      ))}
      {[op.eveningStart, op.eveningEnd].map((hour) => (
        <g key={hour} transform={`rotate(${hour * 15} 200 200)`}>
          <path d="M200 26v50" stroke="white" strokeWidth="1.5" />
          <circle cx="200" cy="73" r="3.5" fill="white" />
        </g>
      ))}
      <text className="dial-number" x="200" y="202">
        {op.eveningPercent}%
      </text>
      <text x="200" y="231" className="dial-label">
        контактов вечером
      </text>
      <text x="200" y="262" className="dial-time">
        {eveningWindowLabel}
      </text>
    </svg>
  );
}

export default function Operations() {
  return (
    <>
      <div className="operations-grid">
        <div className="evening-model"><Dial /><Evening/></div>
        <div className="speed">
          <p>Медиана первого касания</p>
          <strong>{firstTouchLabel}</strong>
          {[
            [op.response15MinutesPercent, "Получают ответ за 15 минут"],
            [op.response3WorkHoursPercent, "Получают ответ за 3 рабочих часа"],
            [op.automatedFirstPercent, "Сообщения, на которые сначала отвечает только автоматика"],
          ].map(([value, label]) => (
            <div className="response" key={value}>
              <b>{value}%</b>
              <span>{label}</span>
              <div aria-hidden="true">
                <i style={{ width: `${value}%` }} />
              </div>
            </div>
          ))}
          <p className="note">
            Отдел работает {op.departmentDays} дней в неделю. Пиковая нагрузка обычно длится {op.peakDays}{" "}
            дня. Почасовой разбивки обращений нет.
          </p>
        </div>
      </div>
      <div className="contractor">
        <div>
          <h3>Команда подрядчика</h3>
          <p>
            {op.staff} в штате, в среднем {n(op.averageShift, 1)} в смене
          </p>
        </div>
        <dl>
          {[
            [op.callAttempts, "попыток звонка"],
            [op.messages, "сообщений"],
            [`${op.phoneMinutes} мин`, "на линии, включая гудки"],
            [`${n(op.activeHours, 1)} ч`, "активности"],
          ].map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="note">
        Звонки, сообщения и время указаны на менеджера за день. Произведение средних даёт{" "}
        {n(metrics.estimatedCurrentActivity, 2)} чел.-ч зафиксированной активности за смену. Полезное время
        нужно измерять отдельно.
      </p>
    </>
  );
}
