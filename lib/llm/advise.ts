import { z } from "zod";
import { checkProposal, resultOptions, ruleCatalog } from "@/lib/rules/catalog";
import { calculate, lookupPoints, simulateGain, type EngineInput } from "@/lib/rules/engine";
import type { Mode, RulePack } from "@/lib/rules/schema";
import { LlmError, parseJson, type LlmCall } from "./client";

export interface AdviceStep {
  ruleId: string;
  result?: string;
  /** Calculated by the engine, never by the model. */
  gain: number;
  action?: string;
  why?: string;
  feasibility?: "high" | "medium" | "low";
}

const adviceSchema = z.object({
  steps: z
    .array(
      z.object({
        rule_id: z.string().max(100),
        params: z.object({ result: z.string().nullish() }).nullish(),
        action: z.string().min(1).transform((s) => s.trim().slice(0, 300)),
        why: z.string().default("").transform((s) => s.trim().slice(0, 300)),
        feasibility: z.enum(["high", "medium", "low"]),
      }),
    )
    .max(20),
});

/** Second line of defence after the system prompt: advice about faking evidence is dropped. */
const DISHONEST =
  /підроб|сфальсиф|фальш|фальсифік|вигада\S*\s+(досягнен|сертиф|документ|учас)|купи\S*\s+(сертиф|диплом|статт|грамот|авторств)|заднім числом|\b(fake|forge|forging|falsif\w*|fabricat\w*|backdat\w*)\b|buy\s+(a\s+|an\s+)?(certificate|diploma|authorship|article)/iu;
export const isDishonest = (text: string) => DISHONEST.test(text);

export function adviceSystemPrompt(pack: RulePack, lang: "uk" | "en"): string {
  return `You advise a student of ${pack.university.en} on honest ways to earn extra scholarship points before a deadline.
Choose rows only from this catalog:
${ruleCatalog(pack)}

Return only JSON: {"steps": [{"rule_id": id, "params": {"result"?: string}, "action": string, "why": string, "feasibility": "high" | "medium" | "low"}]}

Rules:
- At least 3 and at most 5 steps, each a different row, most realistic first. One concrete sentence per action.
- Never state or estimate points: they are calculated elsewhere.
- Judge feasibility against the number of days left. Peer-reviewed publications and patents rarely fit into a few weeks.
- Do not name specific events, contests or journals: you cannot verify that they exist or are open.
- Refer to the university only as "${lang === "uk" ? "Університет" : "the University"}". Do not name other organisations.
- Do not claim how long an organisation, registry or journal takes, or what it will accept: you cannot know. Tell the student to check.
- Never suggest forging, buying, backdating or exaggerating documents or achievements. If something was really done but has no document, suggest asking the organiser for one.
- Write action and why in ${lang === "uk" ? "Ukrainian" : "English"}.`;
}

export interface AdviseInput {
  pack: RulePack;
  mode: Mode;
  input: EngineInput;
  today: string;
  deadline: string | null;
  lang: "uk" | "en";
}

export async function advise(req: AdviseInput, call: LlmCall): Promise<AdviceStep[]> {
  const result = calculate(req.input, req.pack, req.mode);
  // Only rule ids and numbers are sent: no names, titles or contacts.
  const summary = {
    mode: req.mode,
    today: req.today,
    deadline: req.deadline,
    total: result.total,
    total_ceiling: result.totalCap,
    categories: result.categories.map((c) => ({ id: c.categoryId, points: c.points, ceiling: c.maxCap, items: c.count })),
    not_counted: result.notCounted.map((i) => ({ rule_id: i.ruleId, reason: i.code })),
  };

  const deadline = Date.now() + 55_000;
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await call({ deadline, system: adviceSystemPrompt(req.pack, req.lang), user: JSON.stringify(summary) });
    const parsed = adviceSchema.safeParse(parseJson(raw));
    if (!parsed.success) continue;
    const seen = new Set<string>();
    const steps: AdviceStep[] = [];
    for (const s of parsed.data.steps) {
      const check = checkProposal(req.pack, s.rule_id, { result: s.params?.result });
      if (!check.rule || check.problems.length || seen.has(check.rule.id)) continue;
      if (isDishonest(`${s.action} ${s.why}`)) continue;
      const gain = simulateGain(req.input, req.pack, req.mode, check.rule.id, check.result);
      if (gain <= 0) continue;
      seen.add(check.rule.id);
      steps.push({ ruleId: check.rule.id, result: check.result, gain, action: s.action, why: s.why, feasibility: s.feasibility });
    }
    if (!steps.length) continue;
    // Rejected steps can leave fewer than three: fill up from the table.
    for (const g of gaps(req.pack, req.input, req.mode)) {
      if (steps.length >= 3) break;
      if (!seen.has(g.ruleId)) steps.push(g);
    }
    const order = { high: 0, medium: 1, low: 2 };
    const rank = (s: AdviceStep) => (s.feasibility ? order[s.feasibility] : 3);
    return steps.slice(0, 5).sort((a, b) => rank(a) - rank(b));
  }
  throw new LlmError("invalid_output");
}

/**
 * Works without any LLM: the smallest step in every category that would still add points.
 * Ordered by table value, because near the ceiling a journal article and a club may add the same amount.
 */
export function gaps(pack: RulePack, input: EngineInput, mode: Mode): AdviceStep[] {
  return pack.categories
    .flatMap((category) => {
      const options = pack.rules
        .filter((r) => r.categoryId === category.id)
        .flatMap((r) => {
          const results = resultOptions(r);
          return (results.length ? results : [undefined]).map((result) => ({
            ruleId: r.id,
            result,
            gain: simulateGain(input, pack, mode, r.id, result),
            table: lookupPoints(pack, r, { result }).points,
          }));
        })
        .filter((s) => s.gain > 0)
        .sort((a, b) => a.table - b.table);
      return options.slice(0, 1);
    })
    .sort((a, b) => a.table - b.table)
    .map(({ ruleId, result, gain }) => ({ ruleId, result, gain }));
}
