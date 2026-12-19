"use client";

import { motion, useSpring, useTransform } from "motion/react";
import { useReducedMotionPreference } from "./use-reduced-motion";

// The paper fan is an illustration. No panel represents an observation.
const sheets = Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  const x = Math.round(59 + t * 510);
  const top = Math.round(428 - 327 * (0.8 * t + 0.1 * (1 - Math.cos(t * Math.PI))));
  const foot = Math.round(585 - t * 134 + 27 * Math.sin(t * Math.PI * 1.5));
  const edge = `M${x} ${foot} V${top + 32} Q${x} ${top + 10} ${x + 20} ${top} l148 -74`;
  return { edge, path: `${edge} V${foot - 84} Z` };
});

const spring = { stiffness: 105, damping: 20, mass: 0.75 };

export default function CoverArt() {
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const reduced = useReducedMotionPreference();
  // Both halves of the orbit and the markers share a single offset so
  // the orbit stays closed while moving in counterpoint to the sun.
  const offset = useTransform(() => -0.38 * y.get() + 0.15 * x.get());
  const orbit = { y: reduced ? 0 : offset };
  return (
    <div
      className="cover-art"
      aria-hidden="true"
      onPointerMove={(event) => {
        if (reduced || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        x.set(36 * ((event.clientX - box.left) / box.width - 0.5));
        y.set(32 * ((event.clientY - box.top) / box.height - 0.5));
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <svg viewBox="0 0 800 630" fill="none">
        <defs>
          <linearGradient id="paper-face" x2="1" y2="0">
            <stop stopColor="#85b5ff" />
            <stop offset=".045" stopColor="#4a80ff" />
            <stop offset=".15" stopColor="#173cf8" />
            <stop offset=".32" stopColor="#040d67" />
            <stop offset="1" stopColor="#02073d" />
          </linearGradient>
          <linearGradient id="paper-light" x2=".12" y2="1">
            <stop stopColor="#adcaff" />
            <stop offset=".26" stopColor="#4169ff" stopOpacity=".43" />
            <stop offset=".65" stopColor="#0a22ed" stopOpacity=".15" />
            <stop offset="1" stopColor="#00043f" stopOpacity=".84" />
          </linearGradient>
          <linearGradient id="sun" x2=".3" y2="1">
            <stop stopColor="#ff6e2e" />
            <stop offset="1" stopColor="#ff310e" />
          </linearGradient>
          <linearGradient id="end-face" x2=".86" y2=".48">
            <stop stopColor="#9cbfff" />
            <stop offset=".48" stopColor="#345fff" />
            <stop offset="1" stopColor="#1027db" />
          </linearGradient>
        </defs>
        <g stroke="#22252e" strokeWidth="1.1">
          <path d="M19 90h14m-7 -7v14M734 548h14m-7 -7v14M28 548h14m-7 -7v14" />
          <path d="M26 472L737 117M26 364L737 9" strokeDasharray="3 5" opacity=".42" />
        </g>
        <motion.g style={{ x: reduced ? 0 : x, y: reduced ? 0 : y }}>
          <circle className="sun" cx="270" cy="222" r="142" fill="url(#sun)" />
        </motion.g>
        <motion.g style={orbit} stroke="#111522" strokeWidth="1.45">
          <path className="trajectory orbit-back" pathLength="1" d="M18 488C-66 348 711 -34 781 116" />
          <circle cx="98" cy="344.6" r="6" fill="#111522" stroke="none" />
        </motion.g>
        {sheets.map(({ edge, path }, i) => (
          <g key={i} className="sheet" style={{ animationDelay: `${i * 32}ms` }}>
            <path d={path} fill={i === sheets.length - 1 ? "url(#end-face)" : "url(#paper-face)"} />
            <path d={path} fill="url(#paper-light)" />
            <path d={edge} stroke="#c0e4ff" strokeWidth="1.35" />
          </g>
        ))}
        <motion.g style={orbit}>
          <path
            className="trajectory"
            pathLength="1"
            d="M18 488C98 626 851 264 781 116"
            stroke="#141724"
            strokeWidth="1.6"
          />
          <circle cx="393" cy="438" r="11" fill="#ff501d" />
          <circle cx="775" cy="174" r="6.5" fill="#141724" />
        </motion.g>
      </svg>
    </div>
  );
}
