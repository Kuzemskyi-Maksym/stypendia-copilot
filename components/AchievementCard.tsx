"use client";
import { findRule, formatDate, type ItemResult } from "@/lib/rules/engine";
import type { Achievement } from "@/lib/types";
import { useApp } from "./AppState";

export function AchievementCard({ a, item, onEdit, onRemove }: { a: Achievement; item: ItemResult; onEdit: () => void; onRemove: () => void }) {
  const { pack, t, l, num } = useApp();
  const rule = findRule(pack, a.ruleId);
  const meta = [a.organizer, a.date && formatDate(a.date), a.result && pack.resultLabels[a.result] && l(pack.resultLabels[a.result])].filter(Boolean);
  return (
    <li className="panel flex gap-4">
      <p className={`w-14 shrink-0 text-right text-3xl font-bold tabular-nums ${item.counted ? "text-ok" : "text-muted"}`}>{num(item.points)}</p>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold break-words">{a.title || t("Без назви", "Untitled")}</h3>
        <p className="text-sm text-muted">{rule ? l(rule.label) : t("Рядок таблиці не обрано", "No table row selected")}</p>
        {meta.length > 0 && <p className="text-sm text-muted">{meta.join(" · ")}</p>}
        <p className={`mt-1 text-sm ${item.counted ? "" : "text-bad"}`}>
          {!item.counted && <strong>{t("Не зараховано. ", "Not counted. ")}</strong>}
          {l(item.reason)}
        </p>
        <div className="-ml-2 mt-1 flex">
          <button type="button" className="btn-quiet" onClick={onEdit} aria-label={`${t("Змінити", "Edit")}: ${a.title}`}>
            {t("Змінити", "Edit")}
          </button>
          <button type="button" className="btn-quiet text-bad" onClick={onRemove} aria-label={`${t("Видалити", "Delete")}: ${a.title}`}>
            {t("Видалити", "Delete")}
          </button>
        </div>
      </div>
    </li>
  );
}
