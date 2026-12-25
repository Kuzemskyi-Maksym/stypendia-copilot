import { z } from "zod";

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
  }, "not a real calendar date");

export const achievementSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().max(500),
  organizer: z.string().max(300).optional(),
  date: isoDate.nullable(),
  ruleId: z.string().max(100).nullable(),
  /** Column of the points table: first, second, participant, granted… */
  result: z.string().max(50).optional(),
  /** For "up to N" rows: points stated in the supervisor's submission. */
  declaredPoints: z.number().min(0).max(1000).optional(),
  /** Only for rows that require affiliation with the university. */
  affiliated: z.boolean().optional(),
  publicationStatus: z.enum(["published", "accepted"]).optional(),
  isOlympiad: z.boolean().optional(),
  hasDocument: z.boolean(),
  /** Not achieved yet: only counts in the "what if" scenario. */
  planned: z.boolean().optional(),
  link: z.string().max(500).optional(),
  evidence: z.array(z.string().max(500)).max(10).optional(),
  source: z.enum(["manual", "ai"]).default("manual"),
});
export type Achievement = z.infer<typeof achievementSchema>;

export const SCHOLARSHIPS = ["academic", "president", "parliament", "cabinet"] as const;
export type Scholarship = (typeof SCHOLARSHIPS)[number];

export const profileSchema = z.object({
  name: z.string().max(200),
  faculty: z.string().max(200),
  year: z.string().max(20),
  group: z.string().max(50),
  phone: z.string().max(50),
  email: z.string().max(200),
  scholarship: z.enum(SCHOLARSHIPS),
  /** Average grade for the last session, 0–100. */
  averageGrade: z.number().min(0).max(100).nullable(),
  semesterStart: isoDate,
  semesterEnd: isoDate,
  studyStart: isoDate,
  /** Application deadline: a week before the session starts (clause 3.7). */
  deadline: isoDate.nullable(),
  achievements: z.array(achievementSchema).max(300),
});
export type StudentProfile = z.infer<typeof profileSchema>;

export const modeOf = (s: Scholarship) => (s === "academic" ? "regular" : "presidential");
