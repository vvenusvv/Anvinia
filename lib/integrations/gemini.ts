import { z } from "zod";
import type { FeedItem } from "./rss";

// Lite: picking and summarising headlines needs speed, not depth (full Flash took over 40 s).
// "latest" alias so the app keeps working when Google retires a model version.
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const TIMEOUT_S = 40; // under the 60 s function limit of the scheduled tick, which also fetches the feeds

export const NewsDigest = z.object({
  highlight: z.string().describe("2-3 sentence overview of the most important stories today"),
  items: z.array(z.object({
    index: z.number().int().describe("index of the story in the input list"),
    summary: z.string().describe("one-sentence neutral summary"),
  })),
});

/** Picks the most relevant stories for the user's topics and summarises them. */
export const NEWS_SYSTEM =
  "You are a news editor writing a personal morning briefing. Choose the most important, non-duplicate stories, " +
  "favouring the reader's topics. Summaries are factual and based only on the provided headline and snippet.";

export const newsPrompt = (items: FeedItem[], topics: string[], max: number) =>
  `Reader topics: ${topics.join(", ")}\nPick at most ${max} stories.\n\n` +
  items.map((it, i) => `[${i}] (${it.source}) ${it.title}\n${it.snippet ?? ""}`).join("\n\n");

/** Maps the model's picks back onto the feed items. */
export function pickStories(items: FeedItem[], out: z.infer<typeof NewsDigest>, max: number) {
  return {
    highlight: out.highlight,
    items: out.items
      .filter((x) => items[x.index])
      .slice(0, max)
      .map((x) => ({ ...items[x.index], summary: x.summary })),
  };
}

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

/** Picks and summarises stories via the Gemini REST API (no SDK needed). */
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
