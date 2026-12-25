/** Thin REST clients for Gemini and Groq. Keys are read on the server only. */
export type LlmErrorCode = "no_key" | "upstream" | "invalid_output";

export class LlmError extends Error {
  constructor(
    public code: LlmErrorCode,
    message: string = code,
  ) {
    super(message);
  }
}

export interface LlmFile {
  mimeType: string;
  base64: string;
}

export interface LlmRequest {
  system: string;
  user: string;
  file?: LlmFile;
}

export type LlmCall = (req: LlmRequest) => Promise<string>;

const TIMEOUT_MS = 25_000;

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new LlmError("upstream", e instanceof Error ? e.name : "network");
  }
  if (!res.ok) throw new LlmError("upstream", `HTTP ${res.status}`);
  return res.json();
}

async function gemini(req: LlmRequest, key: string): Promise<string> {
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const parts: unknown[] = [{ text: req.user }];
  if (req.file) parts.push({ inline_data: { mime_type: req.file.mimeType, data: req.file.base64 } });
  const data = (await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { "x-goog-api-key": key },
    {
      system_instruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json" },
    },
  )) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  return (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
}

async function groq(req: LlmRequest, key: string): Promise<string> {
  const data = (await post(
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${key}` },
    {
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.user },
      ],
    },
  )) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

/** Gemini first. Groq takes over for text-only requests when Gemini is missing or failing. */
export const callLlm: LlmCall = async (req) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = req.file ? undefined : process.env.GROQ_API_KEY;
  if (!geminiKey && !groqKey) throw new LlmError("no_key");
  if (geminiKey) {
    try {
      return await gemini(req, geminiKey);
    } catch (e) {
      if (!groqKey) throw e;
    }
  }
  return groq(req, groqKey!);
};

export function parseJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
