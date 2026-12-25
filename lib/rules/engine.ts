/**
 * The only place in the product where points are calculated.
 * Pure functions: no network, no clock, no LLM.
 */
import type { Achievement, StudentProfile } from "@/lib/types";
import type { L10n, Mode, PeriodType, Rule, RulePack } from "./schema";

export type ReasonCode =
  | "counted"
  | "estimated"
  | "trimmed"
  | "no_rule"
  | "bad_result"
  | "not_awarded"
  | "planned"
  | "not_affiliated"
  | "accepted_only"
  | "no_date"
  | "outside_period"
  | "no_document"
  | "duplicate"
  | "cap_reached";

export interface ItemResult {
  achievementId: string;
  counted: boolean;
  /** Points after the category ceiling. */
  points: number;
  /** Points from the table, before any ceiling. */
  rawPoints: number;
  ruleId: string | null;
  code: ReasonCode;
  reason: L10n;
}

export interface CategoryResult {
  categoryId: string;
  points: number;
  rawPoints: number;
  /** Ceiling in force for this student, or null when the order sets none. */
  cap: number | null;
  /** Highest ceiling the category can reach. */
  maxCap: number | null;
  count: number;
}

export interface EngineResult {
  mode: Mode;
  period: Period;
  items: ItemResult[];
  categories: CategoryResult[];
  /** Sum of category results before the overall ceiling. */
  uncappedTotal: number;
  total: number;
  totalCap: number | null;
  notCounted: ItemResult[];
}

export interface Period {
  type: PeriodType;
  start: string;
  end: string;
}

export type EngineInput = Pick<StudentProfile, "achievements" | "semesterStart" | "semesterEnd" | "studyStart">;

export interface EngineOptions {
  /** "What if" scenario: planned items count as done, documented and published. */
  includePlanned?: boolean;
}

export function findRule(pack: RulePack, id: string | null | undefined): Rule | undefined {
  return id ? pack.rules.find((r) => r.id === id) : undefined;
}

/** ISO dates compare correctly as strings. Both period ends are inclusive. */
export function resolvePeriod(type: PeriodType, p: Omit<EngineInput, "achievements">): Period {
  if (type === "semester") return { type, start: p.semesterStart, end: p.semesterEnd };
  if (type === "entire_study") return { type, start: p.studyStart, end: p.semesterEnd };
  const [year, month] = p.semesterEnd.split("-").map(Number);
  const startYear = month >= 9 ? year : year - 1;
  return { type, start: `${startYear}-09-01`, end: `${startYear + 1}-08-31` };
}

export const formatDate = (iso: string) => iso.split("-").reverse().join(".");

interface Lookup {
  points: number;
  code: ReasonCode;
  reason: L10n;
}

const no = (code: ReasonCode, uk: string, en: string): Lookup => ({ points: 0, code, reason: { uk, en } });

/** Reads the table cell for one achievement, ignoring dates and documents. */
export function lookupPoints(pack: RulePack, rule: Rule, a: Pick<Achievement, "result" | "declaredPoints">): Lookup {
  const page = rule.source.page;
  const ok = (points: number): Lookup => ({
    points,
    code: "counted",
    reason: {
      uk: `Балів за таблицею: ${points} (с. ${page} наказу).`,
      en: `Table value: ${points} (page ${page} of the order).`,
    },
  });

  const s = rule.scoring;
  if (s.type === "fixed") return ok(s.points);

  if (s.type === "upTo") {
    if (a.declaredPoints === undefined) {
      return {
        points: s.max,
        code: "estimated",
        reason: {
          uk: `Орієнтовно: до ${s.max} балів. Точну кількість визначає подання керівника.`,
          en: `Estimate: up to ${s.max} points. The supervisor's submission sets the exact number.`,
        },
      };
    }
    return ok(Math.max(0, Math.min(a.declaredPoints, s.max)));
  }

  if (!a.result || !Object.hasOwn(s.points, a.result)) {
    return no("bad_result", "Не вказано результат, який є в цьому рядку таблиці.", "The result is missing or is not in this table row.");
  }
  const value = s.points[a.result];
  const label = pack.resultLabels[a.result];
  if (value === null) {
    return no(
      "not_awarded",
      `«${label.uk}» у цьому рядку таблиці балів не дає (прочерк у наказі).`,
      `"${label.en}" gives no points in this row (a dash in the order).`,
    );
  }
  return ok(value);
}

function evaluate(a: Achievement, rule: Rule | undefined, pack: RulePack, mode: Mode, period: Period, whatIf: boolean): Lookup {
  if (!rule) return no("no_rule", "Не обрано рядок таблиці балів.", "No table row selected.");
  if (a.planned && !whatIf) {
    return no("planned", "Ще в планах: враховується лише у сценарії «що, якщо».", "Still planned: counted only in the what-if scenario.");
  }
  const assumeDone = Boolean(a.planned && whatIf);
  const cell = lookupPoints(pack, rule, a);
  if (cell.code === "bad_result" || cell.code === "not_awarded") return cell;

  if (rule.requiresAffiliation && !a.affiliated) {
    return no("not_affiliated", "Потрібна афіліація до Університету.", "Affiliation with the University is required.");
  }
  if (rule.isPublication && a.publicationStatus === "accepted" && !assumeDone && !pack.profiles[mode].acceptedPublicationsCount) {
    return no(
      "accepted_only",
      "Прийнято до друку, але ще не опубліковано: у цьому режимі рахуються лише опубліковані роботи.",
      "Accepted but not published yet: this mode counts published work only.",
    );
  }
  if (!a.date) return no("no_date", "Немає дати: неможливо перевірити період.", "No date, so the period cannot be checked.");
  if (a.date < period.start || a.date > period.end) {
    const span = `${formatDate(period.start)} – ${formatDate(period.end)}`;
    return no("outside_period", `Поза періодом зарахування ${span}.`, `Outside the counting period ${span}.`);
  }
  if (!a.hasDocument && !assumeDone) {
    return no("no_document", `Немає підтвердного документа. Потрібно: ${rule.document.uk}.`, `No supporting document. Needed: ${rule.document.en}.`);
  }
  return cell;
}

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function calculate(input: EngineInput, pack: RulePack, mode: Mode, options: EngineOptions = {}): EngineResult {
  const profile = pack.profiles[mode];
  const period = resolvePeriod(profile.period, input);

  const items = input.achievements.map((a): ItemResult => {
    const rule = findRule(pack, a.ruleId);
    const e = evaluate(a, rule, pack, mode, period, options.includePlanned ?? false);
    return {
      achievementId: a.id,
      counted: e.points > 0,
      points: e.points,
      rawPoints: e.points,
      ruleId: rule?.id ?? null,
      code: e.code,
      reason: e.reason,
    };
  });

  const byId = new Map(input.achievements.map((a) => [a.id, a]));
  const categories = pack.categories.map((category): CategoryResult => {
    const eligible = items
      .filter((i) => i.counted && findRule(pack, i.ruleId)?.categoryId === category.id)
      .sort((x, y) => y.rawPoints - x.rawPoints);

    // The same event entered twice (say, "participant" and "2nd place") counts once, at the higher value.
    const seen = new Set<string>();
    const unique = eligible.filter((item) => {
      const a = byId.get(item.achievementId)!;
      const title = normalise(a.title);
      const key = `${title}|${a.date}`;
      if (title && seen.has(key)) {
        Object.assign(item, {
          counted: false,
          points: 0,
          code: "duplicate",
          reason: {
            uk: "Дублікат: те саме досягнення вже зараховано з вищим або таким самим балом.",
            en: "Duplicate: the same achievement is already counted at an equal or higher value.",
          },
        } satisfies Partial<ItemResult>);
        return false;
      }
      seen.add(key);
      return true;
    });

    const cap = category.countCap ? (unique.length >= 2 ? category.countCap.many : category.countCap.one) : null;
    let left = cap ?? Infinity;
    for (const item of unique) {
      const given = Math.min(item.rawPoints, left);
      left -= given;
      if (given === item.rawPoints) continue;
      item.points = given;
      item.counted = given > 0;
      item.code = given > 0 ? "trimmed" : "cap_reached";
      item.reason =
        given > 0
          ? { uk: `Зараховано ${given} з ${item.rawPoints}: стеля категорії ${cap}.`, en: `${given} of ${item.rawPoints} counted: the category ceiling is ${cap}.` }
          : { uk: `Стелю категорії (${cap}) уже вичерпано.`, en: `The category ceiling (${cap}) is already used up.` };
    }

    return {
      categoryId: category.id,
      points: unique.reduce((sum, i) => sum + i.points, 0),
      rawPoints: unique.reduce((sum, i) => sum + i.rawPoints, 0),
      cap,
      maxCap: category.countCap?.many ?? null,
      count: unique.length,
    };
  });

  const uncappedTotal = categories.reduce((sum, c) => sum + c.points, 0);
  return {
    mode,
    period,
    items,
    categories,
    uncappedTotal,
    total: profile.totalCap === null ? uncappedTotal : Math.min(uncappedTotal, profile.totalCap),
    totalCap: profile.totalCap,
    notCounted: items.filter((i) => !i.counted),
  };
}

/** Regular: R = 0.95·average + 0.05·Σb (clause 3.6). Named scholarships: a plain sum, for comparison only. */
export function rating(pack: RulePack, mode: Mode, averageGrade: number | null, extraPoints: number): number | null {
  if (averageGrade === null) return null;
  const r = pack.profiles[mode].rating;
  const value = r.type === "sum" ? averageGrade + extraPoints : r.academic * averageGrade + r.extra * extraPoints;
  return Math.round(value * 100) / 100;
}

/** How much the total grows if the student adds one more documented achievement. Respects every ceiling. */
export function simulateGain(input: EngineInput, pack: RulePack, mode: Mode, ruleId: string, result?: string): number {
  const before = calculate(input, pack, mode);
  const extra: Achievement = {
    id: "__simulated__",
    title: "",
    date: before.period.end,
    ruleId,
    result,
    affiliated: true,
    publicationStatus: "published",
    hasDocument: true,
    source: "manual",
  };
  const after = calculate({ ...input, achievements: [...input.achievements, extra] }, pack, mode);
  return after.total - before.total;
}
