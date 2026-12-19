"use client";

import { useEffect } from "react";
import { useReducedMotionPreference } from "./use-reduced-motion";

// Only animate diagrams on first encounter. The default SSR state is the
// complete diagram, including when scripts are disabled or the user prints.
export default function DiagramMotion() {
  const reduced = useReducedMotionPreference();
  useEffect(() => {
    if (reduced) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("drawn");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.18 },
    );
    document.querySelectorAll(".columns,.dial,.roadmap").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [reduced]);
  return null;
}
