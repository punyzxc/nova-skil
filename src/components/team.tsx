import type { CSSProperties } from "react";

const hair = [
  "M14 21V12Q15 0 31 5L37 2V13Q29 18 19 14V21Z",
  "M11 29Q8 3 24 3T37 31H30V16L22 11Q19 18 15 19V29Z",
  "M13 20C9 16 10 10 13 9C12 3 19 2 22 4C26 0 32 3 32 5C39 4 40 13 35 14H18V20Z",
  "M13 21V13C13 4 18 4 21 4C22 -2 33 -1 32 7Q38 10 35 18L26 12L16 18V21Z",
];

export default function Team({ count, minimum }: { count: number; minimum: number }) {
  return (
    <div className="team" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <div
          key={i}
          style={{ "--seat-lag": i % 8 } as CSSProperties}
          className={i < count ? (i >= minimum ? "spare" : "working") : i < minimum ? "missing" : ""}
        >
          <svg viewBox="0 0 48 52">
            <path fill="currentColor" d="M12 32L2 36L-2 52H50L46 36L33 31Z" />
            <path fill="#fff" d="M18 22H30V31L34 32L24 46L14 32L18 31Z" />
            <path fill="#fff" d="M16 17L24 12L34 15V21A9 9 0 0 1 16 21Z" />
            <path fill="#101831" d={hair[i % hair.length]} />
            <path stroke="#101831" strokeWidth="1.8" d="M23 18v2M30 18v2M24 25h4" />
            {i % 3 === 0 && (
              <g fill="none" stroke="#101831" strokeWidth="1.2">
                <circle cx="22" cy="19" r="3.5" />
                <circle cx="31" cy="19" r="3.5" />
                <path d="M25 19h3M19 18l-4-1" />
              </g>
            )}
          </svg>
        </div>
      ))}
    </div>
  );
}
