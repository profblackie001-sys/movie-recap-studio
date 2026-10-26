import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

export class AiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function parseJson<T>(text: string): T {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new AiError("AI returned an empty response.", 500);
  return JSON.parse(text.slice(start, end + 1)) as T;
}

/** Fallback: user's own Google Gemini key (no Lovable credits). */
async function runGemini<T>(system: string, prompt: string): Promise<T> {
  try {
    return await callGemini<T>("gemini-3.5-flash", system, prompt);
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    if (status === 401 || status === 403) throw e;
    return callGemini<T>("gemini-3.5-flash-lite", system, prompt);
  }
}

async function callGemini<T>(model: string, system: string, prompt: string): Promise<T> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) throw new AiError("Gemini key is not configured.", 401);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(45000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: system + "\nRespond ONLY with a single valid JSON object." }],
        },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  ).catch(() => {
    throw new AiError("Gemini took too long to respond.", 504);
  });
  const body = (await res.json().catch(() => null)) as any;
  if (!res.ok) {
    throw new AiError(
      res.status === 429
        ? "Gemini free limit reached — wait a minute and try again."
        : body?.error?.message ?? "Gemini request failed.",
      res.status,
    );
  }
  const text: string =
    body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ??
    "";
  return parseJson<T>(text);
}

/** Tries Lovable AI first; falls back to Gemini when credits are out or AI is unavailable. */
export async function runJson<T>(system: string, prompt: string): Promise<T> {
  const hasGemini = !!process.env["GEMINI_API_KEY"];
  try {
    return await runGateway<T>(system, prompt);
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    if (hasGemini && [401, 402, 403].includes(status)) return runGemini<T>(system, prompt);
    throw e;
  }
}

async function runGateway<T>(system: string, prompt: string): Promise<T> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new AiError("AI is not configured.", 401);

  let runId: string | undefined;
  let failStatus: number | undefined;
  let failMessage: string | undefined;
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers);
      if (runId) headers.set("X-Lovable-AIG-Run-ID", runId);
      const res = await fetch(input, { ...init, headers });
      runId ??= res.headers.get("X-Lovable-AIG-Run-ID") ?? undefined;
      if (!res.ok) {
        failStatus = res.status;
        try {
          const body = await res.clone().json();
          failMessage = body?.message ?? body?.error?.message;
        } catch {
          /* ignore */
        }
      }
      return res;
    },
  });

  const result = streamText({
    model: provider.responses(MODEL),
    instructions: system + "\nRespond ONLY with a single valid JSON object. No markdown fences.",
    messages: [{ role: "user", content: prompt }],
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  let text = "";
  try {
    text = await result.text;
  } catch (e) {
    const status = failStatus ?? 500;
    const msg =
      failMessage ??
      (status === 429
        ? "Rate limited — please wait a moment and try again."
        : status === 402
          ? "AI credits exhausted. Add credits in workspace settings to continue."
          : (e as Error).message || "AI request failed.");
    throw new AiError(msg, status);
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new AiError("AI returned an empty response.", 500);
  return JSON.parse(text.slice(start, end + 1)) as T;
}
