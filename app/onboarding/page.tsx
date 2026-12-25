"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/AppState";
import { kpi2026 } from "@/lib/rules/pack";
import { download, parsePack, parseProfile } from "@/lib/storage";
import type { Scholarship, StudentProfile } from "@/lib/types";

export default function Onboarding() {
  const { profile, update, pack, customPack, setCustomPack, mode, t, l } = useApp();
  const [message, setMessage] = useState<string | null>(null);
  const scholarships: [Scholarship, string][] = [
    ["academic", t("Академічна (звичайна або підвищена)", "Academic (regular or increased)")],
    ["president", t("Президента України", "President of Ukraine")],
    ["parliament", t("Верховної Ради України", "Verkhovna Rada (parliament)")],
    ["cabinet", t("Кабінету Міністрів України", "Cabinet of Ministers")],
  ];
  const text = (key: "name" | "faculty" | "year" | "group" | "phone" | "email", label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label>
      {label}
      <input className="field" value={profile[key]} onChange={(e) => update({ [key]: e.target.value })} maxLength={key === "year" ? 20 : key === "group" || key === "phone" ? 50 : 200} {...props} />
    </label>
  );
  const date = (key: "semesterStart" | "semesterEnd" | "studyStart" | "deadline", label: string) => (
    <label>
      {label}
      <input className="field" type="date" value={profile[key] ?? ""} onChange={(e) => (e.target.value || key === "deadline") && update({ [key]: e.target.value || null } as Partial<StudentProfile>)} />
    </label>
  );
  const importFile = async (file: File | undefined, kind: "profile" | "pack") => {
    if (!file) return;
    const content = file.size < 2_000_000 ? await file.text() : "";
    if (kind === "profile") {
      const p = parseProfile(content);
      if (p) update(p);
      setMessage(p ? t("Профіль імпортовано.", "Profile imported.") : t("Це не файл профілю Stypendia Copilot. Нічого не змінено.", "This is not a Stypendia Copilot profile. Nothing was changed."));
    } else {
      const p = parsePack(content);
      if (p) setCustomPack(p);
      setMessage(p ? t(`Набір правил «${p.university.uk}» увімкнено.`, `Rule pack "${p.university.en}" is active.`) : t("Набір правил не пройшов перевірку схеми. Нічого не змінено.", "The rule pack failed schema validation. Nothing was changed."));
    }
  };
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("Профіль", "Profile")}</h1>
      <section className="panel grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="font-semibold">{l(pack.university)}</p>
          <p className="text-sm text-muted">{l(pack.order)}</p>
        </div>
        <label>
          {t("Стипендія", "Scholarship")}
          <select className="field" value={profile.scholarship} onChange={(e) => update({ scholarship: e.target.value as Scholarship })}>
            {scholarships.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Середній бал за останню сесію (0–100)", "Average grade for the last session (0–100)")}
          <input
            className="field"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="any"
            value={profile.averageGrade ?? ""}
            onChange={(e) => update({ averageGrade: e.target.value === "" ? null : Math.min(100, Math.max(0, Number(e.target.value))) })}
          />
        </label>
        <p className="text-sm text-muted sm:col-span-2">
          {pack.profiles[mode].note && l(pack.profiles[mode].note)}
          {(profile.scholarship === "parliament" || profile.scholarship === "cabinet") && ` ${t("Для цієї стипендії поки діють ті самі правила, що й для Президентської.", "For now this scholarship uses the same rules as the presidential one.")}`}
        </p>
        {date("semesterStart", t("Початок семестру", "Semester start"))}
        {date("semesterEnd", t("Кінець семестру", "Semester end"))}
        {date("studyStart", t("Початок навчання", "Start of studies"))}
        {date("deadline", t("Дедлайн подання (за тиждень до сесії)", "Application deadline (a week before the session)"))}
      </section>
      <section className="panel grid gap-4 sm:grid-cols-2" aria-labelledby="contacts">
        <h2 id="contacts" className="text-xl font-bold sm:col-span-2">
          {t("Дані для подання", "Details for the form")}
        </h2>
        {text("name", t("Прізвище, імʼя, по батькові", "Full name"), { autoComplete: "name" })}
        {text("faculty", t("Факультет або інститут", "Faculty or institute"))}
        {text("year", t("Курс", "Year"), { inputMode: "numeric" })}
        {text("group", t("Група", "Group"))}
        {text("phone", t("Телефон", "Phone"), { type: "tel", autoComplete: "tel" })}
        {text("email", t("Електронна адреса", "Email"), { type: "email", autoComplete: "email" })}
        <p className="text-sm text-muted sm:col-span-2">{t("Ці дані лишаються у твоєму браузері.", "These details stay in your browser.")}</p>
      </section>
      <Link href="/achievements" className="btn btn-primary">
        {t("Далі: досягнення", "Next: achievements")}
      </Link>
      <details className="panel">
        <summary className="min-h-11 content-center font-semibold">{t("Перенести профіль або підключити правила іншого вишу", "Move your profile or use another university's rules")}</summary>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={() => download("stypendia-profile.json", JSON.stringify(profile, null, 2))}>
            {t("Експортувати профіль", "Export profile")}
          </button>
          <label className="btn focus-within:border-accent">
            {t("Імпортувати профіль", "Import profile")}
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void importFile(e.target.files?.[0], "profile")} />
          </label>
          <button type="button" className="btn" onClick={() => download("kpi-2026.json", JSON.stringify(kpi2026, null, 2))}>
            {t("Завантажити правила КПІ як шаблон", "Download the KPI rules as a template")}
          </button>
          <label className="btn focus-within:border-accent">
            {t("Підключити свій набір правил", "Load your own rule pack")}
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void importFile(e.target.files?.[0], "pack")} />
          </label>
          {customPack && (
            <button type="button" className="btn" onClick={() => setCustomPack(null)}>
              {t("Повернути правила КПІ 2026", "Back to the KPI 2026 rules")}
            </button>
          )}
        </div>
        {message && (
          <p role="status" className="mt-3 rounded-md bg-sunken px-3 py-2">
            {message}
          </p>
        )}
      </details>
    </div>
  );
}
