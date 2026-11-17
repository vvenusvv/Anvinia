import type { FeedItem } from "./rss";
import { NEWS_SYSTEM, NewsDigest, newsPrompt, pickStories } from "./claude";

// "latest" alias so the app keeps working when Google retires a model version.
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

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
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: NEWS_SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: newsPrompt(items, topics, max) }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schema },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${j?.error?.message ?? res.statusText}`);
  const text = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error(`Gemini returned no text (${j?.candidates?.[0]?.finishReason ?? j?.promptFeedback?.blockReason ?? "unknown"})`);
  return pickStories(items, NewsDigest.parse(JSON.parse(text)), max);
}
