import { PRESS_RED } from "@/lib/brand";
// Pure helpers for the weekly AI & tech-tools trends digest (no DB or network, so they are easy to test).
import { z } from "zod";
import type { DiscordPayload } from "@/lib/integrations/discord";
import { parse, type ISODate } from "@/lib/dates";

export type TrendSource = { title: string; url: string; source: string; snippet: string | null };

export const TrendsOut = z.object({
  trends: z.array(z.object({ title: z.string(), why: z.string(), items: z.array(z.number().int()) })),
  tools: z.array(z.number().int()),
});

export type TrendDigest = { trends: { title: string; why: string; links: TrendSource[] }[]; tools: TrendSource[] };
export type TrendMeta = { week: string; start: ISODate; end: ISODate };

/** Model-written text must not carry links: drop Markdown link targets, bare URLs and brackets. */
const plain = (s: string) => s.replace(/\]\([^)]*\)/g, "").replace(/https?:\/\/\S+/g, "").replace(/[[\]]/g, "").replace(/\s{2,}/g, " ").trim();

const uniq = (xs: number[], items: TrendSource[]) => [...new Set(xs)].filter((i) => items[i]).map((i) => items[i]);

/** Maps the model's indices back to stored items; links always come from our data, never from the model. */
export function pickTrends(items: TrendSource[], out: z.infer<typeof TrendsOut>): TrendDigest {
  return {
    trends: out.trends
      .map((t) => ({ title: plain(t.title), why: plain(t.why), links: uniq(t.items, items).slice(0, 3) }))
      .filter((t) => new Set(t.links.map((l) => l.source)).size >= 2)
      .slice(0, 5),
    tools: uniq(out.tools, items).slice(0, 5),
  };
}

export const TRENDS_SYSTEM =
  "You are an analyst writing a short weekly note on trends in AI and tech tools for one busy reader. " +
  "A trend is a topic that several different sources covered during the week, not a single launch. " +
  "Pick 3 to 5 trends. Each trend must cite items from at least 2 different sources, 2 or 3 items each, by index. " +
  "Give each a short title and 1-2 sentences: what is happening and why it matters. " +
  "Then list up to 5 new tools worth a look, by index. In a quiet week return fewer trends; never pad or invent. " +
  "Use only the provided titles and snippets.";

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export const trendsPrompt = (items: TrendSource[]) =>
  items.map((it, i) => `[${i}] (${it.source}) ${it.title}\n${clip(it.snippet ?? "", 300)}`).join("\n\n");

const day = (d: ISODate) => parse(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const period = (m: TrendMeta) => `${day(m.start)}–${day(m.end)}`;
const esc = (s: string) => s.replace(/([\[\]])/g, "\\$1");

export function renderTrendsMarkdown(d: TrendDigest, m: TrendMeta): string {
  const L = ["---", `week: ${m.week}`, `period: ${m.start} to ${m.end}`, "type: weekly-trends", "tags: [trends]", "---", ""];
  L.push(`# Weekly trends · ${period(m)}`, "");
  if (!d.trends.length) L.push("_A quiet week: no trend showed up across several sources._", "");
  d.trends.forEach((t, i) => {
    L.push(`## ${i + 1}. ${t.title}`, t.why, "");
    for (const l of t.links) L.push(`- [${esc(l.title)}](${l.url}) · ${l.source}`);
    L.push("");
  });
  if (d.tools.length) {
    L.push("## New tools worth a look");
    for (const l of d.tools) L.push(`- [${esc(l.title)}](${l.url}) · ${l.source}`);
    L.push("");
  }
  return L.join("\n");
}

/** Joins whole lines while they fit, so a link is never cut in half. */
const fit = (lines: string[], max: number) =>
  lines.reduce((out, l) => (out.length + l.length + 1 <= max ? (out ? `${out}\n${l}` : l) : out), "");

/** One embed; clips keep it under Discord's limits (field 1024, name 256, 6000 per message). */
export function renderTrendsDiscord(d: TrendDigest, m: TrendMeta, appUrl?: string): DiscordPayload {
  const link = (l: TrendSource) => `[${clip(esc(l.title), 80)}](${l.url}) · ${l.source}`;
  const fields = d.trends.map((t, i) => ({
    name: clip(`${i + 1}. ${t.title}`, 80),
    // 5 × (80 + 950) + tools 600 stays under 6000
    value: fit([clip(t.why, 400), ...t.links.map((l) => `• ${link(l)}`)], 950),
    inline: false,
  }));
  if (d.tools.length) fields.push({ name: "New tools worth a look", value: fit(d.tools.map(link), 600) || "—", inline: false });
  return {
    embeds: [{
      title: `Weekly trends · ${period(m)}`,
      url: appUrl ? `${appUrl}/insights` : undefined,
      description: d.trends.length ? undefined : "A quiet week: no trend showed up across several sources.",
      color: PRESS_RED,
      fields,
    }],
  };
}

/** The week's items for Gemini (caller passes newest first); null when there is nothing to summarise. */
export function buildTrendsInput(rows: TrendSource[]): TrendSource[] | null {
  return rows.length ? rows.slice(0, 600) : null; // cap keeps the call inside the tick's time limit
}

/** Obsidian path: a "Weekly Trends" folder next to the daily briefings folder. */
export function trendsPath(briefingFolder: string, week: string) {
  const parent = briefingFolder.includes("/") ? briefingFolder.slice(0, briefingFolder.lastIndexOf("/") + 1) : "";
  return `${parent}Weekly Trends/${week}.md`;
}
