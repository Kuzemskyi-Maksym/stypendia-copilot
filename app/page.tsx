"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppState";
import { calculate } from "@/lib/rules/engine";
import { kpi2026 } from "@/lib/rules/pack";
import { demoProfile } from "@/lib/storage";

const demo = demoProfile();
const demoResult = calculate(demo, kpi2026, "regular");
const SAMPLE = ["d3", "d4", "d5", "d8"];

export default function Home() {
  const { t, l, loadDemo, profile, isDemo } = useApp();
  const router = useRouter();
  const started = !isDemo && (profile.name || profile.achievements.length > 0);
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:py-10">
      <div>
        <h1 className="text-4xl leading-tight font-bold tracking-tight sm:text-5xl">{t("Скільки додаткових балів тобі дасть комісія?", "How many extra points will the committee give you?")}</h1>
        <p className="mt-4 max-w-prose text-lg text-muted">
          {t(
            "Додай сертифікати й публікації. Застосунок порахує бали за наказом КПІ 2026 року, пояснить, що не зараховано, і заповнить подання у Word.",
            "Add your certificates and publications. The app scores them by the 2026 KPI order, explains what does not count, and fills in the Word application form.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={started ? "/achievements" : "/onboarding"} className="btn btn-primary">
            {started ? t("Продовжити", "Continue") : t("Порахувати мої бали", "Calculate my points")}
          </Link>
          <button
            type="button"
            className="btn"
            onClick={() => {
              loadDemo();
              router.push("/results");
            }}
          >
            {t("Показати на прикладі", "Load demo student")}
          </button>
        </div>
      </div>
      <figure className="panel">
        <figcaption className="text-sm text-muted">{t("Приклад розрахунку за семестр", "Example for one semester")}</figcaption>
        <ul className="divide-y divide-line">
          {SAMPLE.map((id) => {
            const a = demo.achievements.find((x) => x.id === id)!;
            const item = demoResult.items.find((x) => x.achievementId === id)!;
            return (
              <li key={id} className="flex gap-4 py-3">
                <span className={`w-10 shrink-0 text-right text-2xl font-bold tabular-nums ${item.counted ? "text-ok" : "text-muted"}`}>{item.points}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{a.title}</span>
                  <span className={`block text-sm ${item.counted ? "text-muted" : "text-bad"}`}>{l(item.reason)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </figure>
    </div>
  );
}
