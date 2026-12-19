"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, Printer, X } from "lucide-react";

const sections = [
  ["overview", "Обзор"],
  ["demand", "Динамика"],
  ["operations", "Обработка"],
  ["funnel", "Конверсия"],
  ["workforce", "Команда"],
  ["recommendation", "Решение"],
];

export default function Navigation() {
  const [active, setActive] = useState("overview");
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const elements = sections.map(([id]) => document.getElementById(id)!);
    const update = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const section = elements.findLast((el) => el.getBoundingClientRect().top <= window.innerHeight * 0.34);
      setActive(atEnd ? "recommendation" : (section?.id ?? "overview"));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <header
      className="report-nav"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="wrap mast">
        <a href="#overview" className="brand" translate="no" onClick={() => setOpen(false)}>
          <svg width="40" height="36" viewBox="0 0 40 36" aria-hidden="true">
            <path fill="currentColor" d="M0 8 11 1v27L0 35zm14 0 11-7v27l-11 7zm14 0 11-7v27l-11 7z" />
          </svg>
          NovaSkill
        </a>
        <button
          className="menu-toggle"
          ref={toggle}
          aria-expanded={open}
          aria-controls="chapters"
          onClick={() => setOpen(!open)}
        >
          Разделы {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav aria-label="Разделы отчёта" id="chapters" className={open ? "opened" : ""}>
          {sections.map(([id, title], i) => (
            <a
              key={id}
              href={`#${id}`}
              aria-label={`0${i + 1} ${title}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => setOpen(false)}
            >
              {title}
            </a>
          ))}
        </nav>
        <button className="header-link" onClick={() => window.print()} aria-label="Печать отчёта">
          <Printer size={17} aria-hidden="true" />
          <span>Печать</span>
        </button>
      </div>
    </header>
  );
}
