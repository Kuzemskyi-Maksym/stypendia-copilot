"use client";
import { useState } from "react";
import { findRule, lookupPoints } from "@/lib/rules/engine";
import type { Achievement } from "@/lib/types";
import { useApp } from "./AppState";

export const newAchievement = (): Achievement => ({
  id: `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  title: "",
  date: null,
  ruleId: null,
  hasDocument: false,
  source: "manual",
});

export function AchievementForm({ initial, onSave, onCancel }: { initial: Achievement; onSave: (a: Achievement) => void; onCancel: () => void }) {
  const { pack, t, l } = useApp();
  const [a, setA] = useState(initial);
  const set = (patch: Partial<Achievement>) => setA((x) => ({ ...x, ...patch }));
  const rule = findRule(pack, a.ruleId);
  const cell = rule && lookupPoints(pack, rule, a);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Drop values that belong to a previously chosen row.
    onSave({
      ...a,
      title: a.title.trim(),
      organizer: a.organizer?.trim() || undefined,
      link: a.link?.trim() || undefined,
      result: rule?.scoring.type === "byResult" ? a.result : undefined,
      declaredPoints: rule?.scoring.type === "upTo" ? a.declaredPoints : undefined,
      publicationStatus: rule?.isPublication ? (a.publicationStatus ?? "published") : undefined,
      affiliated: rule?.requiresAffiliation ? Boolean(a.affiliated) : undefined,
      isOlympiad: rule?.canBeOlympiad ? a.isOlympiad : undefined,
    });
  };

  return (
    <form onSubmit={submit} className="panel grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2">
        {t("Що це за досягнення", "Type of achievement")}
        <select className="field" required value={a.ruleId ?? ""} onChange={(e) => set({ ruleId: e.target.value || null, result: undefined })}>
          <option value="">{t("Обери рядок таблиці балів", "Choose a row of the points table")}</option>
          {pack.categories.map((c) => (
            <optgroup key={c.id} label={l(c.label)}>
              {pack.rules
                .filter((r) => r.categoryId === c.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {l(r.label)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      {rule?.scoring.type === "byResult" && (
        <label>
          {t("Результат", "Result")}
          <select className="field" required value={a.result ?? ""} onChange={(e) => set({ result: e.target.value || undefined })}>
            <option value="">{t("Обери результат", "Choose a result")}</option>
            {Object.entries(rule.scoring.points).map(([key, points]) => (
              <option key={key} value={key}>
                {l(pack.resultLabels[key])} ({points ?? t("без балів", "no points")})
              </option>
            ))}
          </select>
        </label>
      )}
      {rule?.scoring.type === "upTo" && (
        <label>
          {t(`Балів у поданні керівника (до ${rule.scoring.max})`, `Points in the submission (up to ${rule.scoring.max})`)}
          <input
            className="field"
            type="number"
            inputMode="numeric"
            min={0}
            max={rule.scoring.max}
            value={a.declaredPoints ?? ""}
            onChange={(e) => set({ declaredPoints: e.target.value === "" ? undefined : Number(e.target.value) })}
          />
        </label>
      )}
      {rule?.isPublication && (
        <label>
          {t("Стан публікації", "Publication status")}
          <select className="field" value={a.publicationStatus ?? "published"} onChange={(e) => set({ publicationStatus: e.target.value as "published" | "accepted" })}>
            <option value="published">{t("Опубліковано", "Published")}</option>
            <option value="accepted">{t("Прийнято до друку", "Accepted for print")}</option>
          </select>
        </label>
      )}

      <label className="sm:col-span-2">
        {t("Назва заходу або публікації", "Name of the event or publication")}
        <input className="field" required maxLength={500} value={a.title} onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label>
        {t("Організатор або видання", "Organiser or journal")}
        <input className="field" maxLength={300} value={a.organizer ?? ""} onChange={(e) => set({ organizer: e.target.value })} />
      </label>
      <label>
        {t("Дата", "Date")}
        <input className="field" type="date" required value={a.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} />
      </label>
      <label className="sm:col-span-2">
        {t("Посилання або бібліографічний опис", "Link or bibliographic reference")}
        <input className="field" maxLength={500} value={a.link ?? ""} onChange={(e) => set({ link: e.target.value })} />
      </label>

      <fieldset className="sm:col-span-2">
        <legend className="sr-only">{t("Умови", "Conditions")}</legend>
        <label className="check">
          <input type="checkbox" checked={a.hasDocument} onChange={(e) => set({ hasDocument: e.target.checked })} />
          <span>
            {t("Є підтвердний документ", "I have the supporting document")}
            {rule && <span className="block text-sm text-muted">{l(rule.document)}</span>}
          </span>
        </label>
        {rule?.requiresAffiliation && (
          <label className="check">
            <input type="checkbox" checked={Boolean(a.affiliated)} onChange={(e) => set({ affiliated: e.target.checked })} />
            {t("Робота афілійована з Університетом", "The work is affiliated with the University")}
          </label>
        )}
        {rule?.canBeOlympiad && (
          <label className="check">
            <input type="checkbox" checked={Boolean(a.isOlympiad)} onChange={(e) => set({ isOlympiad: e.target.checked })} />
            {t("Це олімпіада (для неї в поданні окремий розділ)", "This is an olympiad (it has its own section in the form)")}
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={Boolean(a.planned)} onChange={(e) => set({ planned: e.target.checked || undefined })} />
          {t("Ще в планах: лише для сценарію «що, якщо»", "Still planned: only for the what-if scenario")}
        </label>
      </fieldset>

      {cell && <p className="rounded-md bg-sunken px-3 py-2 sm:col-span-2">{l(cell.reason)}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button className="btn btn-primary">{t("Зберегти", "Save")}</button>
        <button type="button" className="btn" onClick={onCancel}>
          {t("Скасувати", "Cancel")}
        </button>
      </div>
    </form>
  );
}
