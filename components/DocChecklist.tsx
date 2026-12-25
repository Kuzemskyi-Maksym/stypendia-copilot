"use client";
import { findRule } from "@/lib/rules/engine";
import { useApp } from "./AppState";

export function DocChecklist() {
  const { profile, pack, result, saveAchievement, t, l } = useApp();
  // Only items a document can still help: wrong period or a dash in the table cannot be fixed by paperwork.
  const relevant = result.items.filter((i) => i.counted || i.code === "no_document" || i.code === "cap_reached").map((i) => profile.achievements.find((a) => a.id === i.achievementId)!);
  const have = relevant.filter((a) => a.hasDocument).length;
  return (
    <section className="panel" aria-labelledby="checklist">
      <h2 id="checklist" className="text-xl font-bold">
        {t("Чекліст документів", "Document checklist")}
      </h2>
      <p className="mt-1 text-muted">{relevant.length ? t(`Готово ${have} з ${relevant.length}.`, `${have} of ${relevant.length} ready.`) : t("Спершу додай досягнення.", "Add achievements first.")}</p>
      <ul className="mt-2 divide-y divide-line">
        {relevant.map((a) => {
          const rule = findRule(pack, a.ruleId)!;
          return (
            <li key={a.id} className="py-2">
              <label className="check">
                <input type="checkbox" checked={a.hasDocument} onChange={(e) => saveAchievement({ ...a, hasDocument: e.target.checked })} />
                <span className="min-w-0 break-words">
                  <span className="font-medium">{a.title}</span>
                  <span className="block text-sm text-muted">{l(rule.document)}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
