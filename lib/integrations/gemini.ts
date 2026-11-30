import { z } from "zod";
import type { FeedItem } from "./rss";
import { pickTrends, TRENDS_SYSTEM, TrendsOut, trendsPrompt, type TrendDigest, type TrendSource } from "@/lib/modules/insights/trends-logic";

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

export type Part =
  | { text: string }
  | { fileData: { fileUri: string; mimeType?: string }; videoMetadata?: { startOffset?: string; endOffset?: string } }
  | { inlineData: { mimeType: string; data: string } };

/** `generationConfig` adds fields to the request's generationConfig (e.g. mediaResolution). */
type GeminiOpts = { timeoutS?: number; generationConfig?: Record<string, unknown> };

/** One call to the Gemini REST API (no SDK needed) with the retries shared by every caller; returns the response JSON. */
async function callGemini(system: string, parts: Part[], generationConfig: object, tools: object[] | undefined, opts: GeminiOpts) {
  const timeoutS = opts.timeoutS ?? TIMEOUT_S;
  const call = (thinking: boolean) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      ...(tools ? { tools } : {}),
      generationConfig: {
        ...generationConfig,
        // Default dynamic thinking made this take over a minute; summaries don't need it.
        ...(thinking ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}),
      },
    }),
    signal: AbortSignal.timeout(timeoutS * 1000),
  }).catch((e: Error) => {
    throw new Error(e.name === "TimeoutError" ? `Gemini (${MODEL}) didn't answer within ${timeoutS}s` : `Gemini request failed: ${e.message}`);
  });
  let thinking = true;
  let res = await call(thinking);
  if (res.status === 400) res = await call((thinking = false)); // model without thinkingLevel "minimal": retry with its default
  if (res.status === 503) { // "high demand" is usually brief and answers fast, so one retry fits in the tick
    await new Promise((r) => setTimeout(r, 3000));
    res = await call(thinking);
  }
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${j?.error?.message ?? res.statusText}`);
  const text: string = j?.candidates?.[0]?.content?.parts?.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error(`Gemini returned no text (${j?.candidates?.[0]?.finishReason ?? j?.promptFeedback?.blockReason ?? "unknown"})`);
  return { j, text };
}

/** One structured-JSON call; returns the parsed JSON. */
export async function generateJson(system: string, parts: Part[] | string, responseSchema: object, opts: GeminiOpts = {}): Promise<unknown> {
  const p = typeof parts === "string" ? [{ text: parts }] : parts;
  const { text } = await callGemini(system, p, { ...opts.generationConfig, responseMimeType: "application/json", responseSchema }, undefined, opts);
  return JSON.parse(text);
}

/** A Google-Search-grounded call (no schema: the API doesn't allow JSON mode with tools); returns the text and the pages it drew on. */
export async function generateGrounded(system: string, prompt: string, opts: GeminiOpts = {}): Promise<{ text: string; urls: { title: string; url: string }[] }> {
  const { j, text } = await callGemini(system, [{ text: prompt }], {}, [{ google_search: {} }], opts);
  const chunks: { web?: { uri?: string; title?: string } }[] = j?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const urls = chunks.filter((c) => c.web?.uri).map((c) => ({ title: c.web!.title ?? c.web!.uri!, url: c.web!.uri! }));
  return { text, urls };
}

/** Picks and summarises stories via Gemini. */
export async function summariseNewsGemini(items: FeedItem[], topics: string[], max = 8) {
  return pickStories(items, NewsDigest.parse(await generateJson(NEWS_SYSTEM, newsPrompt(items, topics, max), schema)), max);
}

const trendsSchema = {
  type: "OBJECT",
  properties: {
    trends: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING", description: "short trend title" },
          why: { type: "STRING", description: "1-2 sentences: what is happening and why it matters" },
          items: { type: "ARRAY", items: { type: "INTEGER" }, description: "indices of 2-3 example items from at least 2 sources" },
        },
        required: ["title", "why", "items"],
      },
    },
    tools: { type: "ARRAY", items: { type: "INTEGER" }, description: "indices of up to 5 new tools worth a look" },
  },
  required: ["trends", "tools"],
};

/** Weekly trends summary over the stored feed items. */
export async function summariseTrendsGemini(items: TrendSource[]): Promise<TrendDigest> {
  return pickTrends(items, TrendsOut.parse(await generateJson(TRENDS_SYSTEM, trendsPrompt(items), trendsSchema)));
}
