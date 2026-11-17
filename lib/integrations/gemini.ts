import type { FeedItem } from "./rss";
import { NEWS_SYSTEM, NewsDigest, newsPrompt, pickStories } from "./claude";

// Lite: picking and summarising headlines needs speed, not depth (full Flash took over 40 s).
// "latest" alias so the app keeps working when Google retires a model version.
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const TIMEOUT_S = 40; // under the 60 s function limit of the scheduled tick, which also fetches the feeds

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

const schema = {
  type: "OBJECT",
  properties: {
    highlight: { type: "STRING", description: "2-3 sentence overview of the most important stories today" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          index: { type: "INTEGER", description: "index of the story in the input list" },
          summary: { type: "STRING", description: "one-sentence neutral summary" },
        },
        required: ["index", "summary"],
      },
    },
  },
  required: ["highlight", "items"],
};

/** Same job as the Claude version, via the Gemini REST API (no SDK needed). */
export async function summariseNewsGemini(items: FeedItem[], topics: string[], max = 8) {
  const call = (thinking: boolean) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: NEWS_SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: newsPrompt(items, topics, max) }] }],
      generationConfig: {
        responseMimeType: "application/json", responseSchema: schema,
        // Default dynamic thinking made this take over a minute; summaries don't need it.
        ...(thinking ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}),
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_S * 1000),
  }).catch((e: Error) => {
    throw new Error(e.name === "TimeoutError" ? `Gemini (${MODEL}) didn't answer within ${TIMEOUT_S}s` : `Gemini request failed: ${e.message}`);
  });
  let res = await call(true);
  if (res.status === 400) res = await call(false); // model without thinkingLevel "minimal": retry with its default
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${j?.error?.message ?? res.statusText}`);
  const text = j?.candidates?.[0]?.content?.parts?.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error(`Gemini returned no text (${j?.candidates?.[0]?.finishReason ?? j?.promptFeedback?.blockReason ?? "unknown"})`);
  return pickStories(items, NewsDigest.parse(JSON.parse(text)), max);
}
