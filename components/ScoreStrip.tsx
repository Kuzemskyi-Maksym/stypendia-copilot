"use client";
import { formatDate } from "@/lib/rules/engine";
import { useApp } from "./AppState";

/** The running total, visible while achievements are being added. */
export function ScoreStrip() {
  const { result, score, t, num, pack, mode } = useApp();
  return (
    <div className="panel flex flex-wrap items-end gap-x-10 gap-y-3" aria-live="polite">
      <div>
        <p className="text-muted">{t("Додаткові бали", "Extra points")}</p>
        <p className="text-4xl font-bold tabular-nums">
          {num(result.total)}
          {result.totalCap !== null && <span className="text-xl font-medium text-muted"> / {result.totalCap}</span>}
        </p>
      </div>
      <div>
        <p className="text-muted">{pack.profiles[mode].rating.type === "sum" ? t("Разом із середнім балом", "With average grade") : t("Рейтинговий бал R", "Rating score R")}</p>
        <p className="text-4xl font-bold tabular-nums">{score === null ? "–" : num(score)}</p>
      </div>
      <p className="text-sm text-muted sm:ml-auto">
        {t("Період", "Period")}: {formatDate(result.period.start)} – {formatDate(result.period.end)}
      </p>
    </div>
  );
}
