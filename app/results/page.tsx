"use client";
import Link from "next/link";
import { AdvisorCards } from "@/components/AdvisorCards";
import { useApp } from "@/components/AppState";
import { NotCounted, ResultsBreakdown, ScenarioCompare } from "@/components/ResultsBreakdown";
import { ScoreStrip } from "@/components/ScoreStrip";

export default function Results() {
  const { pack, mode, profile, update, t, l } = useApp();
  const note = pack.profiles[mode].note;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">{t("Результат", "Result")}</h1>
        <div role="group" aria-label={t("Режим", "Mode")} className="flex rounded-md border border-line bg-surface p-1">
          {(["academic", "president"] as const).map((s) => {
            const m = s === "academic" ? "regular" : "presidential";
            return (
              <button key={s} type="button" aria-pressed={mode === m} onClick={() => mode !== m && update({ scholarship: s })} className="min-h-11 rounded px-3 text-sm font-medium aria-pressed:bg-accent aria-pressed:text-accent-ink">
                {l(pack.profiles[m].label)}
              </button>
            );
          })}
        </div>
      </div>
      <ScoreStrip />
      {note && <p className="text-sm text-muted">{l(note)}</p>}
      {profile.averageGrade === null && (
        <p className="rounded-md bg-warn-soft px-4 py-3 text-warn">
          {t("Щоб побачити рейтинговий бал, вкажи середній бал у ", "To see the rating score, enter your average grade in the ")}
          <Link href="/onboarding" className="underline">
            {t("профілі", "profile")}
          </Link>
          .
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ResultsBreakdown />
        <div className="space-y-6">
          <NotCounted />
          <ScenarioCompare />
        </div>
      </div>
      <AdvisorCards />
      <Link href="/application" className="btn btn-primary">
        {t("Далі: подання", "Next: application")}
      </Link>
    </div>
  );
}
