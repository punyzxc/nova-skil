"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { recommendationText } from "@/lib/report-content";

export default function CopyRecommendation() {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(recommendationText);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }
  return (
    <div className="copy-area">
      <button className="button button-on-blue" onClick={copy}>
        {status === "copied" ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
        {status === "copied" ? "Рекомендация скопирована" : "Копировать рекомендацию"}
      </button>
      <span role="status" className="copy-status">
        {status === "copied"
          ? "Текст готов к отправке команде."
          : status === "error"
            ? "Браузер запретил копирование. Выделите текст ниже и скопируйте вручную."
            : ""}
      </span>
      {status === "error" && (
        <textarea
          aria-label="Рекомендация для ручного копирования"
          readOnly
          value={recommendationText}
          rows={5}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}
