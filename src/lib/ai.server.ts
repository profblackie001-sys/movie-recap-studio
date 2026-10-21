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

/** Streams a gateway call server-side and returns parsed JSON from the final text. */
export async function runJson<T>(system: string, prompt: string): Promise<T> {
  const apiKey = process.env.LOVABLE_API_KEY;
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
    messages: [
      { role: "system", content: system + "\nRespond ONLY with a single valid JSON object. No markdown fences." },
      { role: "user", content: prompt },
    ],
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
