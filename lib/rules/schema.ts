import { z } from "zod";

/** Text in both interface languages. Ukrainian is the source of truth. */
export const l10n = z.object({ uk: z.string().min(1), en: z.string().min(1) });
export type L10n = z.infer<typeof l10n>;

/** Sections of the KPI application form (Zrazok_podannia.doc), in form order. */
export const SECTION_IDS = [
  "intl_olympiads",
  "contests",
  "national_olympiads",
  "articles_scopus",
  "articles_national",
  "patent_applications",
  "patents",
  "conf_scopus",
  "conf_ojs",
  "public_life",
] as const;
export const sectionId = z.enum(SECTION_IDS);
export type SectionId = z.infer<typeof sectionId>;

const points = z.number().int().min(0).max(1000);

export const scoring = z.discriminatedUnion("type", [
  /** One number for the row, e.g. "75". */
  z.object({ type: z.literal("fixed"), points }),
  /** Points depend on the result column. `null` is the "-" cell: the row exists but gives nothing. */
  z.object({ type: z.literal("byResult"), points: z.record(z.string(), points.nullable()) }),
  /** "Up to N": the actual number is written in the supervisor's submission. */
  z.object({ type: z.literal("upTo"), max: points }),
]);

export const ruleSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  categoryId: z.string(),
  label: l10n,
  attributes: z
    .object({
      level: z.string().optional(),
      indexing: z.string().optional(),
      by_specialty: z.boolean().optional(),
    })
    .default({}),
  scoring,
  /** "на особу": every co-author gets the full amount, it is not split. */
  perPerson: z.boolean().default(false),
  /** Counts only if the work is affiliated with the university. */
  requiresAffiliation: z.boolean().default(false),
  /** Has a published / accepted-for-print state. */
  isPublication: z.boolean().default(false),
  /** Can be an olympiad, which has its own sections in the application form. */
  canBeOlympiad: z.boolean().default(false),
  document: l10n,
  /** Form section: one for the row, or one per result (patent vs application). */
  section: z.union([sectionId, z.record(z.string(), sectionId)]),
  source: z.object({ page: z.number().int().positive(), rowLabel: z.string().min(1) }),
  uncertain: z.string().optional(),
});
export type Rule = z.infer<typeof ruleSchema>;

export const categorySchema = z.object({
  id: z.string(),
  label: l10n,
  /** Ceiling that depends on how many submissions there are: "до 20 одне / до 30 два і більше". */
  countCap: z.object({ one: points, many: points }).optional(),
});
export type Category = z.infer<typeof categorySchema>;

export const periodType = z.enum(["semester", "academic_year", "entire_study"]);
export type PeriodType = z.infer<typeof periodType>;

export const modeProfileSchema = z.object({
  label: l10n,
  /** `null` means no ceiling. */
  totalCap: points.nullable(),
  period: periodType,
  acceptedPublicationsCount: z.boolean(),
  rating: z.discriminatedUnion("type", [
    z.object({ type: z.literal("weighted"), academic: z.number(), extra: z.number() }),
    z.object({ type: z.literal("sum") }),
  ]),
  note: l10n.optional(),
});
export type ModeProfile = z.infer<typeof modeProfileSchema>;

export const MODES = ["regular", "presidential"] as const;
export type Mode = (typeof MODES)[number];

export const rulePackSchema = z
  .object({
    id: z.string().min(1),
    version: z.string().min(1),
    university: l10n,
    order: l10n,
    resultLabels: z.record(z.string(), l10n),
    profiles: z.object({ regular: modeProfileSchema, presidential: modeProfileSchema }),
    categories: z.array(categorySchema).min(1).max(50),
    rules: z.array(ruleSchema).min(1).max(300),
  })
  .superRefine((pack, ctx) => {
    const categories = new Set(pack.categories.map((c) => c.id));
    const seen = new Set<string>();
    pack.rules.forEach((rule, i) => {
      const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["rules", i], message });
      if (seen.has(rule.id)) fail(`duplicate rule id "${rule.id}"`);
      seen.add(rule.id);
      if (!categories.has(rule.categoryId)) fail(`unknown category "${rule.categoryId}"`);
      if (rule.scoring.type !== "byResult") {
        if (typeof rule.section !== "string") fail("per-result sections need byResult scoring");
        return;
      }
      for (const result of Object.keys(rule.scoring.points)) {
        if (!pack.resultLabels[result]) fail(`result "${result}" has no label`);
        if (typeof rule.section !== "string" && !rule.section[result]) fail(`result "${result}" has no form section`);
      }
    });
  });
export type RulePack = z.infer<typeof rulePackSchema>;
