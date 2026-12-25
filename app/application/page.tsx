"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/AppState";
import { DocChecklist } from "@/components/DocChecklist";
import { download } from "@/lib/storage";

export default function Application() {
  const { profile, pack, mode, result, t } = useApp();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const missing = [
    !profile.name && t("ПІБ", "full name"),
    !profile.faculty && t("факультет", "faculty"),
    !profile.group && t("група", "group"),
    !profile.phone && t("телефон", "phone"),
    !profile.email && t("електронна адреса", "email"),
    profile.averageGrade === null && t("середній бал", "average grade"),
  ].filter(Boolean);
  const generate = async () => {
    setState("busy");
    try {
      const { applicationBlob } = await import("@/lib/docx/podannia");
      download("Podannia.docx", await applicationBlob(profile, pack, mode));
      setState("done");
    } catch {
      setState("error");
    }
  };
  const count = result.items.filter((i) => i.counted || i.code === "cap_reached").length;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("Подання", "Application")}</h1>
      <section className="panel space-y-4">
        <p>
          {t(
            `У подання за зразком КПІ увійдуть зараховані досягнення: ${count}. Документ українською, його можна редагувати у Word.`,
            `The KPI application form will list your counted achievements: ${count}. The document is in Ukrainian and can be edited in Word.`,
          )}
        </p>
        {missing.length > 0 && (
          <p className="rounded-md bg-warn-soft px-3 py-2 text-warn">
            {t("У профілі бракує: ", "Missing from your profile: ")}
            {missing.join(", ")}.{" "}
            <Link href="/onboarding" className="underline">
              {t("Заповнити", "Fill in")}
            </Link>
          </p>
        )}
        <button type="button" className="btn btn-primary" onClick={generate} disabled={state === "busy"}>
          {t("Згенерувати подання (.docx)", "Generate the form (.docx)")}
        </button>
        <p role="status" className={state === "error" ? "text-bad" : "text-ok"}>
          {state === "done" && t("Готово: файл Podannia.docx завантажено. Перевір його перед поданням.", "Done: Podannia.docx is downloaded. Check it before submitting.")}
          {state === "error" && t("Не вдалося створити файл. Спробуй ще раз.", "Could not create the file. Try again.")}
        </p>
      </section>
      <DocChecklist />
    </div>
  );
}
