import { callLlm, type LlmFile } from "@/lib/llm/client";
import { doiMetadata } from "@/lib/llm/doi";
import { extractAchievement } from "@/lib/llm/extract";
import { fail, llmFailure, rateLimited, readPack } from "@/lib/llm/http";
import { FILE_TYPES, MAX_FILE_BYTES, sniffType } from "@/lib/upload";

export const maxDuration = 60;

/** Reads one document. Nothing is written to disk or logged. */
export async function POST(req: Request) {
  if (rateLimited(req)) return fail("rate_limited", 429);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("bad_request", 400);
  }

  let rawPack: unknown;
  const packField = form.get("pack");
  if (typeof packField === "string") {
    if (packField.length > 200_000) return fail("bad_pack", 400);
    try {
      rawPack = JSON.parse(packField);
    } catch {
      return fail("bad_pack", 400);
    }
  }
  const pack = readPack(rawPack);
  if (!pack) return fail("bad_pack", 400);

  const upload = form.get("file");
  const textField = form.get("text");
  let file: LlmFile | undefined;
  let text: string | undefined;

  if (upload instanceof File) {
    if (upload.size > MAX_FILE_BYTES) return fail("too_large", 413);
    const bytes = Buffer.from(await upload.arrayBuffer());
    const type = sniffType(bytes);
    if (!type || !FILE_TYPES.includes(type)) return fail("bad_type", 415);
    file = { mimeType: type, base64: bytes.toString("base64") };
  } else if (typeof textField === "string" && textField.trim()) {
    text = textField.trim().slice(0, 8000);
  } else {
    return fail("empty", 400);
  }

  try {
    if (text && (process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY)) {
      const metadata = await doiMetadata(text);
      if (metadata) text = `${text}\n\nCrossref: ${metadata}`;
    }
    return Response.json(await extractAchievement({ pack, file, text }, callLlm));
  } catch (e) {
    return llmFailure(e);
  }
}
