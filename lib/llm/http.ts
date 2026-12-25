import { rulePackSchema, type RulePack } from "@/lib/rules/schema";
import { kpi2026 } from "@/lib/rules/pack";
import { LlmError } from "./client";

export const fail = (code: string, status: number) => Response.json({ error: code }, { status });

const WINDOW_MS = 60_000;
const LIMIT = 10;
const hits = new Map<string, number[]>();

/** Best effort: memory is per server instance. Good enough to stop accidental loops on a free key. */
export function rateLimited(req: Request, now = Date.now()): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

/** A custom pack comes from the browser, so it is validated again here. */
export function readPack(raw: unknown): RulePack | null {
  if (raw === undefined || raw === null) return kpi2026;
  const parsed = rulePackSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function llmFailure(e: unknown): Response {
  if (e instanceof LlmError) {
    // Status only. Document content is never logged.
    if (e.code !== "no_key") console.warn(`llm ${e.code}: ${e.message}`);
    const status = e.code === "no_key" ? 503 : 502;
    // For "upstream" the message is only an HTTP status or an error name, so it is safe to show.
    return e.code === "upstream" ? Response.json({ error: e.code, detail: e.message }, { status }) : fail(e.code, status);
  }
  console.error("unexpected error", e instanceof Error ? e.name : "unknown");
  return fail("internal", 500);
}
