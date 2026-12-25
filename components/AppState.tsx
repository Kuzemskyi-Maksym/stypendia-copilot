"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { calculate, rating, type EngineResult } from "@/lib/rules/engine";
import { kpi2026 } from "@/lib/rules/pack";
import type { L10n, Mode, RulePack } from "@/lib/rules/schema";
import { demoProfile, emptyProfile, parsePack, parseProfile, read, write } from "@/lib/storage";
import { modeOf, type Achievement, type StudentProfile } from "@/lib/types";

export type Lang = "uk" | "en";

interface AppState {
  ready: boolean;
  profile: StudentProfile;
  update: (patch: Partial<StudentProfile>) => void;
  saveAchievement: (a: Achievement) => void;
  removeAchievement: (id: string) => void;
  pack: RulePack;
  customPack: RulePack | null;
  setCustomPack: (p: RulePack | null) => void;
  mode: Mode;
  result: EngineResult;
  score: number | null;
  isDemo: boolean;
  loadDemo: () => void;
  leaveDemo: () => void;
  storageOk: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (uk: string, en: string) => string;
  l: (x: L10n) => string;
  num: (n: number) => string;
}

const Ctx = createContext<AppState | null>(null);
export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<StudentProfile>(() => emptyProfile(new Date(2026, 8, 1)));
  const [customPack, setPack] = useState<RulePack | null>(null);
  const [lang, setLangState] = useState<Lang>("uk");
  const [isDemo, setIsDemo] = useState(false);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    setProfile(parseProfile(read("profile")) ?? emptyProfile());
    setPack(parsePack(read("pack")));
    setIsDemo(read("backup") !== null);
    if (read("lang") === "en") setLangState("en");
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) setStorageOk(write("profile", JSON.stringify(profile)));
  }, [profile, ready]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const update = useCallback((patch: Partial<StudentProfile>) => setProfile((p) => ({ ...p, ...patch })), []);
  const saveAchievement = useCallback(
    (a: Achievement) =>
      setProfile((p) => ({
        ...p,
        achievements: p.achievements.some((x) => x.id === a.id) ? p.achievements.map((x) => (x.id === a.id ? a : x)) : [a, ...p.achievements],
      })),
    [],
  );
  const removeAchievement = useCallback((id: string) => setProfile((p) => ({ ...p, achievements: p.achievements.filter((x) => x.id !== id) })), []);

  // The student's own profile is set aside, not overwritten.
  const loadDemo = () => {
    if (!isDemo) write("backup", JSON.stringify(profile));
    setIsDemo(true);
    setProfile(demoProfile());
  };
  const leaveDemo = () => {
    setProfile(parseProfile(read("backup")) ?? emptyProfile());
    write("backup", null);
    setIsDemo(false);
  };
  const setCustomPack = (p: RulePack | null) => {
    setPack(p);
    write("pack", p && JSON.stringify(p));
  };
  const setLang = (next: Lang) => {
    setLangState(next);
    write("lang", next);
  };

  const pack = customPack ?? kpi2026;
  const mode = modeOf(profile.scholarship);
  const result = useMemo(() => calculate(profile, pack, mode), [profile, pack, mode]);

  return (
    <Ctx.Provider
      value={{
        ready, profile, update, saveAchievement, removeAchievement, pack, customPack, setCustomPack, mode, result,
        score: rating(pack, mode, profile.averageGrade, result.total),
        isDemo, loadDemo, leaveDemo, storageOk, lang, setLang,
        t: (uk, en) => (lang === "uk" ? uk : en),
        l: (x) => x[lang],
        num: (n) => n.toLocaleString(lang === "uk" ? "uk-UA" : "en-GB", { maximumFractionDigits: 2 }),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
