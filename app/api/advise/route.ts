import { z } from "zod";
import { advise } from "@/lib/llm/advise";
import { callLlm } from "@/lib/llm/client";
import { fail, llmFailure, rateLimited, readPack } from "@/lib/llm/http";
import { MODES } from "@/lib/rules/schema";
import { achievementSchema, isoDate } from "@/lib/types";

export const maxDuration = 60;

const bodySchema = z.object({
  mode: z.enum(MODES),
  lang: z.enum(["uk", "en"]),
  deadline: isoDate.nullable(),
  semesterStart: isoDate,
  semesterEnd: isoDate,
  studyStart: isoDate,
  achievements: z.array(achievementSchema).max(300),
  pack: z.unknown().optional(),
});

export async function POST(req: Request) {
  if (rateLimited(req)) return fail("rate_limited", 429);
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", 400);
  const { mode, lang, deadline, pack: rawPack, ...input } = parsed.data;
  const pack = readPack(rawPack);
  if (!pack) return fail("bad_pack", 400);
  try {
    const today = new Date().toISOString().slice(0, 10);
    return Response.json({ steps: await advise({ pack, mode, input, today, deadline, lang }, callLlm) });
  } catch (e) {
    return llmFailure(e);
  }
}
