"use client";
import { calculate, rating } from "@/lib/rules/engine";
import { useApp } from "./AppState";

export function ResultsBreakdown() {
  const { pack, result, t, l, num } = useApp();
  return (
    <section className="panel" aria-labelledby="by-category">
      <h2 id="by-category" className="text-xl font-bold">
        {t("Бали за категоріями", "Points by category")}
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {result.categories.map((c) => {
          const label = l(pack.categories.find((x) => x.id === c.categoryId)!.label);
          const limit = c.maxCap ?? result.totalCap;
          return (
            <li key={c.categoryId} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3">
              <span className={c.points ? "font-medium" : "text-muted"}>{label}</span>
              <span className="text-right font-semibold tabular-nums">
                {num(c.points)}
                {c.maxCap !== null && <span className="font-normal text-muted"> / {c.maxCap}</span>}
              </span>
              {limit !== null && (
                <div className="col-span-2 h-2 overflow-hidden rounded-full bg-sunken" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(c.points, limit)}>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (c.points / limit) * 100)}%` }} />
                </div>
              )}
              {c.cap !== null && c.rawPoints > c.cap && (
                <span className="col-span-2 text-sm text-muted">{t(`Набрано ${num(c.rawPoints)}, стеля категорії ${c.cap}.`, `${num(c.rawPoints)} earned, the category ceiling is ${c.cap}.`)}</span>
              )}
            </li>
          );
        })}
      </ul>
      {result.totalCap !== null && result.uncappedTotal > result.totalCap && (
        <p className="mt-3 rounded-md bg-warn-soft px-3 py-2 text-warn">
          {t(`Сума ${num(result.uncappedTotal)} більша за загальну стелю, тому враховується ${result.totalCap}.`, `The sum of ${num(result.uncappedTotal)} is over the overall ceiling, so ${result.totalCap} counts.`)}
        </p>
      )}
    </section>
  );
}

export function NotCounted() {
  const { profile, result, t, l } = useApp();
  if (!result.notCounted.length) return null;
  return (
    <section className="panel" aria-labelledby="not-counted">
      <h2 id="not-counted" className="text-xl font-bold">
        {t("Не зараховано і чому", "Not counted, and why")}
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {result.notCounted.map((i) => (
          <li key={i.achievementId} className="py-3">
            <p className="font-medium break-words">{profile.achievements.find((a) => a.id === i.achievementId)?.title}</p>
            <p className="text-sm text-bad">{l(i.reason)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ScenarioCompare() {
  const { profile, pack, mode, result, score, t, num } = useApp();
  const planned = profile.achievements.filter((a) => a.planned);
  if (!planned.length) return null;
  const next = calculate(profile, pack, mode, { includePlanned: true });
  const nextScore = rating(pack, mode, profile.averageGrade, next.total);
  const columns: [string, number, number | null][] = [
    [t("Зараз", "Now"), result.total, score],
    [t("Якщо встигнути", "If done in time"), next.total, nextScore],
  ];
  return (
    <section className="panel" aria-labelledby="scenario">
      <h2 id="scenario" className="text-xl font-bold">
        {t("Що, якщо", "What if")}
      </h2>
      <p className="mt-1 text-muted">{t(`У планах: ${planned.map((a) => a.title).join("; ")}.`, `Planned: ${planned.map((a) => a.title).join("; ")}.`)}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {columns.map(([label, total, r]) => (
          <div key={label} className="rounded-md bg-sunken p-3">
            <p className="text-sm text-muted">{label}</p>
            <p className="text-3xl font-bold tabular-nums">{num(total)}</p>
            {r !== null && <p className="tabular-nums">R = {num(r)}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
