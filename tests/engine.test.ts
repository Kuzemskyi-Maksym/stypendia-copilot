import { describe, expect, it } from "vitest";
import demo from "@/data/demo-student.json";
import { calculate, rating, resolvePeriod, simulateGain } from "@/lib/rules/engine";
import { kpi2026 as pack } from "@/lib/rules/pack";
import { rulePackSchema, type Mode } from "@/lib/rules/schema";
import { profileSchema, type Achievement } from "@/lib/types";

const dates = { semesterStart: "2026-09-01", semesterEnd: "2027-01-31", studyStart: "2024-09-01" };
let n = 0;
const ach = (ruleId: string | null, extra: Partial<Achievement> = {}): Achievement => ({
  id: `a${++n}`,
  title: `Achievement ${n}`,
  date: "2026-10-15",
  ruleId,
  hasDocument: true,
  affiliated: true,
  source: "manual",
  ...extra,
});
const run = (achievements: Achievement[], mode: Mode = "regular", includePlanned = false) =>
  calculate({ ...dates, achievements }, pack, mode, { includePlanned });
const one = (a: Achievement, mode: Mode = "regular") => run([a], mode).items[0];

// Typed again from the page images, independently of the JSON.
const MATRIX: [string, Record<string, number | null>][] = [
  ["contest_international", { first: 100, second: 90, third: 80, finalist: 70, participant: 60 }],
  ["contest_national", { first: 70, second: 60, third: 50, finalist: 50, participant: 40 }],
  ["contest_city", { first: 60, second: 50, third: 40, finalist: 30, participant: 20 }],
  ["contest_university", { first: 50, second: 40, third: 30, finalist: 20, participant: null }],
  ["ip_invention", { granted: 100, application: 50 }],
  ["ip_utility_model", { granted: 60, application: 30 }],
  ["sport_championship", { first: 100, second: 80, third: 70, participant: 60 }],
  ["sport_international", { first: 50, second: 40, third: 35, participant: 30 }],
  ["sport_national", { first: 40, second: 30, third: 25, participant: 20 }],
  ["sport_city", { first: 30, second: 25, third: 20, participant: 10 }],
  ["sport_university", { first: 20, second: 15, third: 10, participant: null }],
];
const FIXED: [string, number][] = [
  ["ip_copyright", 10],
  ["article_scopus_wos", 100],
  ["article_national", 75],
  ["conf_scopus_wos", 80],
  ["conf_specialty", 40],
  ["conf_other", 20],
  ["expo_abroad", 50],
  ["expo_national", 30],
  ["expo_university", 20],
  ["volunteering_external", 10],
];

describe("table values", () => {
  it.each(MATRIX)("%s matches the order in every column", (id, expected) => {
    for (const [result, points] of Object.entries(expected)) {
      const item = one(ach(id, { result }), "presidential");
      expect([result, item.points]).toEqual([result, points ?? 0]);
      expect(item.counted).toBe(points !== null);
      if (points === null) expect(item.code).toBe("not_awarded");
    }
  });
  it.each(FIXED)("%s gives %i", (id, points) => {
    expect(one(ach(id)).points).toBe(points);
  });
  it("covers every row of the pack", () => {
    const tested = [...MATRIX.map(([id]) => id), ...FIXED.map(([id]) => id), "club", "public_life"];
    expect(tested.sort()).toEqual(pack.rules.map((r) => r.id).sort());
  });
});

describe("category ceilings", () => {
  it("one club: up to 15", () => {
    expect(run([ach("club", { declaredPoints: 15 })]).total).toBe(15);
    expect(run([ach("club", { declaredPoints: 40 })]).total).toBe(15);
  });
  it("two clubs: up to 20, the smaller one is trimmed", () => {
    const r = run([ach("club", { declaredPoints: 12 }), ach("club", { declaredPoints: 10 })]);
    expect(r.items.map((i) => i.points)).toEqual([12, 8]);
    expect(r.items[1].code).toBe("trimmed");
  });
  it("third club gets nothing once the ceiling is used", () => {
    const r = run([ach("club", { declaredPoints: 15 }), ach("club", { declaredPoints: 14 }), ach("club", { declaredPoints: 3 })]);
    expect(r.total).toBe(20);
    expect(r.items[2]).toMatchObject({ counted: false, code: "cap_reached" });
  });
  it("public life: 20 for one submission, 30 for two or more", () => {
    const max = () => ach("public_life", { declaredPoints: 20 });
    expect(run([max()]).total).toBe(20);
    expect(run([max(), max()]).total).toBe(30);
    expect(run([max(), max(), max()]).total).toBe(30);
  });
  it("two small submissions are not rounded up to the ceiling", () => {
    expect(run([ach("public_life", { declaredPoints: 5 }), ach("public_life", { declaredPoints: 6 })]).total).toBe(11);
  });
  it("outside volunteering: 10, 20, still 20", () => {
    const v = () => ach("volunteering_external");
    expect([run([v()]).total, run([v(), v()]).total, run([v(), v(), v()]).total]).toEqual([10, 20, 20]);
  });
  it("an ineligible second submission does not lift the ceiling", () => {
    const r = run([ach("club", { declaredPoints: 15 }), ach("club", { declaredPoints: 15, hasDocument: false })]);
    expect(r.categories.find((c) => c.categoryId === "clubs")).toMatchObject({ points: 15, cap: 15, maxCap: 20 });
  });
  it("undeclared points are shown as an estimate", () => {
    expect(one(ach("club"))).toMatchObject({ points: 15, code: "estimated" });
  });
  it("negative declared points never reduce the total", () => {
    expect(one(ach("club", { declaredPoints: -5 })).points).toBe(0);
  });
});

describe("overall ceiling", () => {
  const big = () => [ach("article_scopus_wos"), ach("article_national")];
  it("regular mode stops at 100 and keeps the uncapped sum", () => {
    expect(run(big())).toMatchObject({ total: 100, uncappedTotal: 175, totalCap: 100 });
  });
  it("presidential mode has no ceiling", () => {
    expect(run(big(), "presidential")).toMatchObject({ total: 175, totalCap: null });
  });
});

describe("per person", () => {
  it("co-authors do not split the points", () => {
    expect(pack.rules.filter((r) => r.perPerson).map((r) => r.id)).toEqual(["ip_invention", "ip_utility_model", "ip_copyright"]);
    expect(one(ach("ip_invention", { result: "granted" })).points).toBe(100);
  });
  it("an invention without affiliation is not counted, copyright is", () => {
    expect(one(ach("ip_invention", { result: "granted", affiliated: false })).code).toBe("not_affiliated");
    expect(one(ach("ip_copyright", { affiliated: false })).points).toBe(10);
  });
});

describe("period", () => {
  it.each([
    ["2026-09-01", true],
    ["2027-01-31", true],
    ["2026-08-31", false],
    ["2027-02-01", false],
  ])("semester boundary %s → %s", (date, counted) => {
    expect(one(ach("conf_other", { date })).counted).toBe(counted);
  });
  it("presidential mode counts the whole period of study", () => {
    const old = ach("conf_other", { date: "2024-09-01" });
    expect(one(old).code).toBe("outside_period");
    expect(one(old, "presidential").counted).toBe(true);
    expect(one(ach("conf_other", { date: "2024-08-31" }), "presidential").code).toBe("outside_period");
  });
  it("academic year follows the semester end", () => {
    expect(resolvePeriod("academic_year", dates)).toMatchObject({ start: "2026-09-01", end: "2027-08-31" });
    expect(resolvePeriod("academic_year", { ...dates, semesterEnd: "2026-12-31" })).toMatchObject({ start: "2026-09-01", end: "2027-08-31" });
  });
  it("no date means not counted", () => {
    expect(one(ach("conf_other", { date: null })).code).toBe("no_date");
  });
});

describe("accepted for print", () => {
  const accepted = () => ach("article_national", { publicationStatus: "accepted" });
  it("counts in regular mode", () => expect(one(accepted()).points).toBe(75));
  it("does not count in presidential mode", () => {
    expect(one(accepted(), "presidential")).toMatchObject({ counted: false, code: "accepted_only" });
  });
  it("published counts in both", () => {
    const a = ach("article_national", { publicationStatus: "published" });
    expect([one(a).points, one(a, "presidential").points]).toEqual([75, 75]);
  });
});

describe("edge cases", () => {
  it("empty profile", () => {
    expect(run([])).toMatchObject({ total: 0, uncappedTotal: 0, items: [], notCounted: [] });
  });
  it("missing document names the document needed", () => {
    const item = one(ach("article_national", { hasDocument: false }));
    expect(item.code).toBe("no_document");
    expect(item.reason.uk).toContain("ДСТУ 8302:2015");
  });
  it("unknown or empty rule gives no points", () => {
    expect(one(ach("made_up_rule")).code).toBe("no_rule");
    expect(one(ach(null)).code).toBe("no_rule");
  });
  it("a result from another row gives no points", () => {
    expect(one(ach("contest_city", { result: "granted" })).code).toBe("bad_result");
    expect(one(ach("contest_city")).code).toBe("bad_result");
    expect(one(ach("contest_city", { result: "toString" })).points).toBe(0);
  });
  it("the same event twice counts once, at the higher value", () => {
    const same = { title: "City Hack", date: "2026-10-01" };
    const r = run([ach("contest_city", { ...same, result: "participant" }), ach("contest_city", { ...same, title: "«city  hack»", result: "second" })]);
    expect(r.total).toBe(50);
    expect(r.items[0].code).toBe("duplicate");
  });
  it("does not mutate its input", () => {
    const input = [ach("club", { declaredPoints: 12 }), ach("club", { declaredPoints: 10 })];
    const copy = structuredClone(input);
    run(input);
    expect(input).toEqual(copy);
  });
});

describe("what-if scenario", () => {
  it("planned items count only when asked", () => {
    const plan = ach("article_national", { planned: true, hasDocument: false, publicationStatus: "accepted" });
    expect(run([plan]).items[0].code).toBe("planned");
    expect(run([plan], "regular", true).total).toBe(75);
    expect(run([plan], "presidential", true).total).toBe(75);
  });
  it("planned items still have to fit the period", () => {
    expect(run([ach("conf_other", { planned: true, date: "2027-03-01" })], "regular", true).total).toBe(0);
  });
});

describe("rating and gains", () => {
  it("uses the official 0.95 / 0.05 formula", () => {
    expect(rating(pack, "regular", 90, 100)).toBe(90.5);
    expect(rating(pack, "regular", null, 100)).toBeNull();
    expect(rating(pack, "presidential", 90, 250)).toBe(340);
  });
  it("gain respects both ceilings", () => {
    const at = (achievements: Achievement[]) => ({ ...dates, achievements });
    expect(simulateGain(at([]), pack, "regular", "club")).toBe(15);
    expect(simulateGain(at([ach("club", { declaredPoints: 15 })]), pack, "regular", "club")).toBe(5);
    expect(simulateGain(at([ach("conf_scopus_wos")]), pack, "regular", "conf_specialty")).toBe(20);
    expect(simulateGain(at([ach("article_scopus_wos")]), pack, "regular", "conf_specialty")).toBe(0);
  });
});

describe("pack and demo data", () => {
  it("rejects broken packs", () => {
    const broken = (patch: object) => rulePackSchema.safeParse({ ...pack, ...patch }).success;
    expect(broken({})).toBe(true);
    expect(broken({ rules: [pack.rules[0], pack.rules[0]] })).toBe(false);
    expect(broken({ categories: pack.categories.slice(1) })).toBe(false);
    expect(broken({ resultLabels: {} })).toBe(false);
  });
  it("demo student is valid and shows both modes", () => {
    const p = profileSchema.parse(demo);
    expect(p.achievements).toHaveLength(12);
    expect(calculate(p, pack, "regular").total).toBe(70);
    expect(calculate(p, pack, "regular", { includePlanned: true }).total).toBe(100);
    // 20 clubs + 40 + 10 + 100 Scopus + 60 olympiad + 30 utility model + 15 public life + 20 sport
    expect(calculate(p, pack, "presidential").total).toBe(295);
  });
});
