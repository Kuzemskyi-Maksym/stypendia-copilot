"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { write } from "@/lib/storage";
import { useApp } from "./AppState";

const REPO = process.env.NEXT_PUBLIC_REPO_URL;

export function Shell({ children }: { children: React.ReactNode }) {
  const { t, lang, setLang, ready, isDemo, leaveDemo, storageOk } = useApp();
  const path = usePathname();
  const steps = [
    ["/onboarding", t("Профіль", "Profile")],
    ["/achievements", t("Досягнення", "Achievements")],
    ["/results", t("Результат", "Result")],
    ["/application", t("Подання", "Application")],
  ];
  const toggleTheme = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    write("theme", next);
  };
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
        {t("До вмісту", "Skip to content")}
      </a>
      <header className="flex flex-wrap items-center justify-between gap-x-4 pt-3">
        <Link href="/" className="flex min-h-11 items-center text-lg font-bold tracking-tight">
          Stypendia Copilot
        </Link>
        <div className="flex">
          <button type="button" className="btn-quiet min-w-11" onClick={() => setLang(lang === "uk" ? "en" : "uk")}>
            {lang === "uk" ? "English" : "Українська"}
          </button>
          <button type="button" className="btn-quiet min-w-11" onClick={toggleTheme}>
            {t("Тема", "Theme")}
          </button>
        </div>
        <nav aria-label={t("Кроки", "Steps")} className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto border-b border-line px-4 sm:mx-0 sm:w-full sm:px-0">
          <ul className="flex gap-1">
            {steps.map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={path === href ? "page" : undefined}
                  className="flex min-h-11 items-center whitespace-nowrap border-b-3 border-transparent px-1.5 text-sm sm:text-base text-muted hover:text-ink aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-ink sm:px-3"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {isDemo && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 rounded-md bg-accent-soft px-4 py-1">
          <span className="py-2">{t("Це демо: вигадана студентка. Твій профіль збережено окремо.", "This is a demo with a made-up student. Your own profile is set aside.")}</span>
          <button type="button" className="btn-quiet" onClick={leaveDemo}>
            {t("Повернутися до мого профілю", "Back to my profile")}
          </button>
        </div>
      )}
      {!storageOk && (
        <p role="alert" className="mt-4 rounded-md bg-warn-soft px-4 py-3 text-warn">
          {t("Браузер не дає зберегти профіль. Експортуй його у файл, перш ніж закрити вкладку.", "The browser will not save the profile. Export it to a file before closing the tab.")}
        </p>
      )}
      <main id="main" className="flex-1 py-6 sm:py-8">
        {ready ? children : <p className="text-muted">{t("Завантаження…", "Loading…")}</p>}
      </main>
      <footer className="space-y-2 border-t border-line py-6 text-sm text-muted">
        <p>
          {t(
            "Орієнтовний розрахунок. Остаточне рішення ухвалює стипендіальна комісія. Файли не зберігаються на сервері: для розбору вони передаються до Google Gemini.",
            "An estimate only. The scholarship committee makes the final decision. Files are not stored on the server: to be read, they are sent to Google Gemini.",
          )}
        </p>
        <p>
          Built by Maksym Kuzemskyi for Cosmo Hacks 2026
          {REPO && (
            <>
              {" · "}
              <a href={REPO} className="text-accent underline">
                GitHub
              </a>
            </>
          )}
        </p>
      </footer>
    </div>
  );
}
