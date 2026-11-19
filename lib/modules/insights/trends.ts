import "server-only";
import { and, desc, eq, gte, lt, lte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { addDays, isoWeek, type ISODate } from "@/lib/dates";
import { fetchFeeds } from "@/lib/integrations/rss";
import { geminiConfigured, summariseTrendsGemini } from "@/lib/integrations/gemini";
import { sendDiscord } from "@/lib/integrations/discord";
import { upsertFile } from "@/lib/integrations/github";
import { buildTrendsInput, renderTrendsDiscord, renderTrendsMarkdown, trendsPath } from "./trends-logic";

/** Saves new feed items (skipping known URLs) and drops items older than 28 days. */
export async function collectTrendItems(today: ISODate, feeds: string[]) {
  const items = await fetchFeeds(feeds, 50);
  if (!items.length) throw new Error("No items could be fetched from the trends feeds");
  const db = await getDb();
  const rows = await db.insert(schema.trendItems).values(items.map((it) => {
    const published = it.published ? new Date(it.published) : null;
    return {
      url: it.url, title: it.title, source: it.source, snippet: it.snippet ?? null, firstSeen: today,
      published: published && !isNaN(published.getTime()) ? published : null,
    };
  })).onConflictDoNothing({ target: schema.trendItems.url }).returning({ id: schema.trendItems.id });
  const deleted = await db.delete(schema.trendItems).where(lt(schema.trendItems.firstSeen, addDays(today, -28))).returning({ id: schema.trendItems.id });
  return { added: rows.length, deleted: deleted.length };
}

/** Summarises the last 7 days of items and delivers the digest. Throws (so the claim is released) when Gemini fails. */
export async function runWeeklyTrends(today: ISODate, feeds: string[]) {
  const week = isoWeek(today);
  const start = addDays(today, -6);
  const results: Record<string, string> = {};
  if (feeds.length) {
    try { results.collect = JSON.stringify(await collectTrendItems(today, feeds)); }
    catch (e) { results.collect = (e as Error).message; } // still summarise what earlier days collected
  }
  const db = await getDb();
  const rows = await db.select().from(schema.trendItems)
    .where(and(gte(schema.trendItems.firstSeen, start), lte(schema.trendItems.firstSeen, today)))
    .orderBy(desc(schema.trendItems.firstSeen), desc(schema.trendItems.id));
  const input = buildTrendsInput(rows);
  if (!input) return { week, results: { ...results, skipped: "no items this week" } };
  if (!geminiConfigured()) throw new Error("Gemini is not connected (GEMINI_API_KEY is not set)");

  const digest = await summariseTrendsGemini(input);
  const meta = { week, start, end: today };
  const markdown = renderTrendsMarkdown(digest, meta);
  await db.insert(schema.trendDigests).values({ week, periodStart: start, periodEnd: today, digest, markdown })
    .onConflictDoUpdate({ target: schema.trendDigests.week, set: { periodStart: start, periodEnd: today, digest, markdown } });
  results.saved = `${digest.trends.length} trends, ${digest.tools.length} tools`;

  try { await sendDiscord(renderTrendsDiscord(digest, meta, process.env.APP_URL)); results.discord = "sent"; }
  catch (e) { results.discord = (e as Error).message; }
  if (process.env.OBSIDIAN_REPO) {
    const path = trendsPath(process.env.OBSIDIAN_FOLDER ?? "Daily Briefings", week);
    try { await upsertFile(path, markdown, `Weekly trends ${week}`); results.obsidian = "committed"; }
    catch (e) { results.obsidian = (e as Error).message; }
  } else results.obsidian = "skipped (OBSIDIAN_REPO not set)";

  const errors = [results.discord, results.obsidian].filter((r) => r !== "sent" && r !== "committed" && !r.startsWith("skipped"));
  await db.update(schema.trendDigests)
    .set({ sentAt: results.discord === "sent" ? new Date() : null, deliveryError: errors.length ? errors.join(" · ") : null })
    .where(eq(schema.trendDigests.week, week));
  return { week, results };
}

export async function latestTrendDigest() {
  const db = await getDb();
  const [row] = await db.select().from(schema.trendDigests).orderBy(desc(schema.trendDigests.periodEnd)).limit(1);
  return row;
}
