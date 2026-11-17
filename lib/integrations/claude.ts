import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { FeedItem } from "./rss";
import type { ParsedRow } from "@/lib/modules/finance/statement";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export function claudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

async function parse<T extends z.ZodType>(opts: {
  schema: T;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  effort: "low" | "medium" | "high";
}): Promise<z.infer<T>> {
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opts.system,
    output_config: { effort: opts.effort, format: zodOutputFormat(opts.schema) },
    messages: [{ role: "user", content: opts.content }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined the request");
  if (res.stop_reason === "max_tokens") throw new Error("Claude response was truncated");
  if (!res.parsed_output) throw new Error("Claude returned no structured output");
  return res.parsed_output as z.infer<T>;
}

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

export async function summariseNews(items: FeedItem[], topics: string[], max = 8) {
  const out = await parse({
    schema: NewsDigest,
    effort: "low",
    system: NEWS_SYSTEM,
    content: [{ type: "text", text: newsPrompt(items, topics, max) }],
  });
  return pickStories(items, out, max);
}

const StatementSchema = z.object({
  transactions: z.array(z.object({
    date: z.string().describe("YYYY-MM-DD"),
    description: z.string(),
    amount: z.number().describe("absolute value, always positive"),
    type: z.enum(["income", "expense"]).describe("expense = money out / purchase; income = money in / refund / salary"),
  })),
});

/** Extracts transactions from a bank or credit-card statement PDF. */
export async function extractStatementPdf(pdf: Buffer): Promise<ParsedRow[]> {
  const out = await parse({
    schema: StatementSchema,
    effort: "medium",
    system:
      "Extract every individual transaction line from this bank or credit card statement. " +
      "Skip opening/closing balances, subtotals and summary rows. Use the transaction date, not the posting date, when both exist.",
    content: [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") } },
      { type: "text", text: "Extract the transactions." },
    ],
  });
  return out.transactions.filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && t.amount > 0);
}
