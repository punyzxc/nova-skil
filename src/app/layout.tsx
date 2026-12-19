import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./charts.css";
import "./workforce.css";
import "./decision.css";
import "./scenario.css";

export const metadata: Metadata = {
  title: "NovaSkill — Sales / 2026 — Анализ отдела продаж",
  description:
    "Спрос, скорость обработки и план собственного отдела продаж. Интерактивный управленческий отчёт NovaSkill за июнь–август 2026.",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f9f9f6" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
