/** Thin REST clients for Gemini and Groq. Keys are read on the server only. */
export type LlmErrorCode = "no_key" | "upstream" | "invalid_output";

export class LlmError extends Error {
  constructor(
    public code: LlmErrorCode,
    message: string = code,
    /** Another model may succeed: overload, quota, timeout or a retired model name. */
    public retryable = false,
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
  /** Epoch ms after which no new attempt starts. The hosting limit is 60 s. */
  deadline?: number;
}

export type LlmCall = (req: LlmRequest) => Promise<string>;

const TIMEOUT_MS = 18_000;
/** Tried in order. New Flash models are often overloaded (HTTP 503), older ones usually answer. */
const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];

async function post(url: string, headers: Record<string, string>, body: unknown, deadline = Infinity): Promise<unknown> {
  const left = Math.min(TIMEOUT_MS, deadline - Date.now());
  if (left < 1000) throw new LlmError("upstream", "deadline");
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(left),
    });
  } catch (e) {
    throw new LlmError("upstream", e instanceof Error ? e.name : "network", true);
  }
  if (!res.ok) throw new LlmError("upstream", `HTTP ${res.status}`, res.status >= 500 || [404, 408, 429].includes(res.status));
  return res.json();
}

async function gemini(req: LlmRequest, key: string, attempts: number): Promise<string> {
  const preferred = process.env.GEMINI_MODEL;
  const models = preferred ? [preferred, ...GEMINI_MODELS.filter((m) => m !== preferred)] : GEMINI_MODELS;
  for (let i = 0; ; i++) {
    try {
      return await geminiModel(models[i % models.length], req, key);
    } catch (e) {
      if (i + 1 >= attempts || !(e instanceof LlmError && e.retryable)) throw e;
      // Every model was busy: overload usually passes in seconds.
      if ((i + 1) % models.length === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

async function geminiModel(model: string, req: LlmRequest, key: string): Promise<string> {
  const parts: unknown[] = [{ text: req.user }];
  if (req.file) parts.push({ inline_data: { mime_type: req.file.mimeType, data: req.file.base64 } });
  const data = (await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { "x-goog-api-key": key },
    {
      system_instruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } },
    },
    req.deadline,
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
    req.deadline,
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
      // With Groq in reserve one try is enough: it answers faster than a queue of overloaded models.
      return await gemini(req, geminiKey, groqKey ? 1 : 9);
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
