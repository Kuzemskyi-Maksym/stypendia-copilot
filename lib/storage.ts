import demo from "@/data/demo-student.json";
import { rulePackSchema, type RulePack } from "@/lib/rules/schema";
import { profileSchema, type StudentProfile } from "@/lib/types";

const KEYS = { profile: "stypendia:profile", backup: "stypendia:before-demo", pack: "stypendia:pack", lang: "stypendia:lang", theme: "stypendia:theme" } as const;
type Key = keyof typeof KEYS;

/** Storage can be blocked or full (private mode, quota). The app must keep working from memory. */
export function read(key: Key): string | null {
  try {
    return localStorage.getItem(KEYS[key]);
  } catch {
    return null;
  }
}
export function write(key: Key, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(KEYS[key]);
    else localStorage.setItem(KEYS[key], value);
    return true;
  } catch {
    return false;
  }
}

function parse<T>(text: string | null, schema: { safeParse(x: unknown): { success: true; data: T } | { success: false } }): T | null {
  if (!text) return null;
  try {
    const r = schema.safeParse(JSON.parse(text));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}
export const parseProfile = (text: string | null) => parse<StudentProfile>(text, profileSchema);
export const parsePack = (text: string | null) => parse<RulePack>(text, rulePackSchema);
export const demoProfile = (): StudentProfile => profileSchema.parse(demo);

/** Autumn semester: 1 Sep – 31 Jan. Spring semester: 1 Feb – 31 Aug. The student can change every date. */
export function emptyProfile(today = new Date()): StudentProfile {
  const month = today.getMonth() + 1;
  const autumnYear = month >= 9 ? today.getFullYear() : today.getFullYear() - 1;
  const autumn = month >= 9 || month === 1;
  return {
    name: "", faculty: "", year: "", group: "", phone: "", email: "",
    scholarship: "academic",
    averageGrade: null,
    semesterStart: autumn ? `${autumnYear}-09-01` : `${autumnYear + 1}-02-01`,
    semesterEnd: autumn ? `${autumnYear + 1}-01-31` : `${autumnYear + 1}-08-31`,
    studyStart: `${autumnYear}-09-01`,
    deadline: null,
    achievements: [],
  };
}

export function download(name: string, content: Blob | string) {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type: "application/json" }) : content);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
