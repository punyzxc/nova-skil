"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotionPreference } from "./use-reduced-motion";
import { formatNumber } from "../lib/format";

interface AnimatedNumberProps {
  value: number;
  digits?: number;
  signed?: boolean;
}

/** Visual interpolation only. Assistive technology always receives the exact target. */
export default function AnimatedNumber({ value, digits = 0, signed = false }: AnimatedNumberProps) {
  const reduceMotion = useReducedMotionPreference();
  const [displayValue, setDisplayValue] = useState(value);
  const visualValue = useRef(value);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const from = visualValue.current;
    if (from === value) return;

    let frame = 0;
    const element = label.current;
    if (!reduceMotion && element) {
      const direction = from < value ? 1 : -1;
      element.animate(
        [
          { transform: `translateY(${direction * 0.105}em)`, opacity: 0.74 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 200, easing: "cubic-bezier(.2,.75,.22,1)" },
      );
    }
    if (reduceMotion) {
      visualValue.current = value;
      // The rendered reduced-motion branch uses value immediately; this keeps
      // the next motion-enabled interaction in sync without a synchronous effect update.
      frame = requestAnimationFrame(() => setDisplayValue(value));
    } else {
      const start = performance.now();
      function tick(now: number) {
        // A frame's timestamp can precede effect setup in that same frame.
        const progress = Math.min(1, Math.max(0, (now - start) / 200));
        const eased = 1 - Math.pow(1 - progress, 3);
        const next = progress === 1 ? value : from + (value - from) * eased;
        visualValue.current = next;
        setDisplayValue(next);
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    // A new target cancels this trajectory and starts at the current visual value.
    return () => {
      cancelAnimationFrame(frame);
      element?.getAnimations().forEach((animation) => animation.cancel());
    };
  }, [value, reduceMotion]);

  function format(number: number) {
    return `${signed && number > 0 ? "+" : ""}${formatNumber(number, digits)}`;
  }

  const target = format(value);
  return (
    <span className="animated-number" aria-label={target}>
      <span ref={label} aria-hidden="true">
        {format(reduceMotion ? value : displayValue)}
      </span>
      <span className="sr-only">{target}</span>
    </span>
  );
}
