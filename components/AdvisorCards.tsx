"use client";
import { useState } from "react";
import { gaps, type AdviceStep } from "@/lib/llm/advise";
import { findRule } from "@/lib/rules/engine";
import { useApp } from "./AppState";
import { useApiError } from "./UploadDropzone";

export function AdvisorCards() {
  const { pack, customPack, profile, mode, lang, t, l, num } = useApp();
  const errorText = useApiError();
  const [steps, setSteps] = useState<AdviceStep[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const { semesterStart, semesterEnd, studyStart, deadline } = profile;
      // Titles, names and links stay in the browser: the server only needs what the engine reads.
      const achievements = profile.achievements.map((a, i) => ({ ...a, id: String(i), title: `#${i}`, organizer: undefined, link: undefined, evidence: undefined }));
      const res = await fetch("/api/advise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, lang, semesterStart, semesterEnd, studyStart, deadline, achievements, pack: customPack ?? undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "upstream");
      setSteps(data.steps);
    } catch (e) {
      setSteps(null);
      setError(e instanceof Error ? e.message : "upstream");
    } finally {
      setBusy(false);
    }
  };

  const shown = steps ?? gaps(pack, profile, mode).slice(0, 5);
  const chance = { high: t("Реально встигнути", "Realistic in time"), medium: t("Можливо встигнути", "Possible in time"), low: t("Навряд чи встигнути", "Unlikely in time") };
  return (
    <section className="panel" aria-labelledby="advice">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="advice" className="text-xl font-bold">
          {t("Що ще можна зробити", "What else you can do")}
        </h2>
        <button type="button" className="btn" onClick={ask} disabled={busy}>
          {busy ? t("Думаю…", "Thinking…") : t("Порадь з огляду на дедлайн (ШІ)", "Advise for my deadline (AI)")}
        </button>
      </div>
      {error && (
        <p role="status" className="mt-3 rounded-md bg-warn-soft px-3 py-2 text-warn">
          {errorText(error)}
        </p>
      )}
      <p className="mt-2 text-sm text-muted">
        {steps ? t("Кроки від ШІ, за потреби доповнені з таблиці. Приріст порахував рушій.", "Steps from the AI, filled up from the table if needed. The engine calculated the gain.") : t("Найменший крок у кожній категорії, де ще є місце для балів.", "The smallest step in each category that still has room for points.")}
      </p>
      {shown.length === 0 && <p className="mt-3">{t("Додаткові бали вже на максимумі.", "Extra points are already at the maximum.")}</p>}
      <ul className="mt-2 divide-y divide-line" aria-busy={busy}>
        {shown.map((s) => {
          const rule = findRule(pack, s.ruleId);
          if (!rule) return null;
          const row = `${l(rule.label)}${s.result ? `: ${l(pack.resultLabels[s.result]).toLowerCase()}` : ""}`;
          return (
            <li key={s.ruleId} className="flex gap-4 py-3">
              <span className="w-14 shrink-0 text-right text-xl font-bold tabular-nums text-ok">+{num(s.gain)}</span>
              <div className="min-w-0">
                <p className="font-medium">{s.action ?? row}</p>
                {s.action && <p className="text-sm text-muted">{row}</p>}
                {s.why && <p className="text-sm">{s.why}</p>}
                <p className="text-sm text-muted">{s.feasibility ? chance[s.feasibility] : `${t("Потрібно", "Needed")}: ${l(rule.document)}`}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
