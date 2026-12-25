import type { Rule, RulePack } from "./schema";

export function resultOptions(rule: Rule): string[] {
  return rule.scoring.type === "byResult" ? Object.keys(rule.scoring.points) : [];
}

/** Compact rule list for prompts. Points are left out on purpose: the model classifies, the engine scores. */
export function ruleCatalog(pack: RulePack): string {
  return pack.rules
    .map((r) => {
      const parts = [r.id, r.label.uk, r.label.en];
      const attrs = Object.entries(r.attributes).map(([k, v]) => `${k}=${v}`);
      if (attrs.length) parts.push(attrs.join(", "));
      const results = resultOptions(r);
      if (results.length) parts.push(`result ∈ {${results.join(", ")}}`);
      return `- ${parts.join(" | ")}`;
    })
    .join("\n");
}

export interface RuleParams {
  level?: string | null;
  result?: string | null;
  indexing?: string | null;
  by_specialty?: boolean | null;
}

/**
 * Checks a proposal against the pack. Unknown rule or a contradicting attribute → no rule.
 * A result outside the row → rule kept, result dropped, so the student has to choose.
 */
export function checkProposal(pack: RulePack, ruleId: string | null, params: RuleParams): { rule: Rule | null; result?: string; problems: string[] } {
  if (!ruleId) return { rule: null, problems: [] };
  const rule = pack.rules.find((r) => r.id === ruleId);
  if (!rule) return { rule: null, problems: ["unknown_rule"] };
  for (const key of ["level", "indexing", "by_specialty"] as const) {
    const expected = rule.attributes[key];
    const got = params[key];
    if (expected !== undefined && got !== undefined && got !== null && got !== expected) {
      return { rule: null, problems: [`${key}_mismatch`] };
    }
  }
  const options = resultOptions(rule);
  if (!options.length) return { rule, problems: [] };
  if (params.result && options.includes(params.result)) return { rule, result: params.result, problems: [] };
  return { rule, problems: ["result_needed"] };
}
