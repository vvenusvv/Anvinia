import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { ISODate } from "@/lib/dates";
import { fetchFeeds } from "@/lib/integrations/rss";
import { claudeConfigured, summariseNews } from "@/lib/integrations/claude";
import { geminiConfigured, summariseNewsGemini } from "@/lib/integrations/gemini";

/** Pulls RSS feeds, has Claude (or Gemini) pick + summarise stories, stores them for `date`. */
export async function refreshNews(date: ISODate, feeds: string[], topics: string[]) {
  const items = await fetchFeeds(feeds);
  if (!items.length) return { highlight: null, count: 0 };
  let picked: { title: string; url: string; source: string; summary?: string }[];
  let highlight: string | null = null;
  if (claudeConfigured() || geminiConfigured()) {
    const digest = claudeConfigured() ? await summariseNews(items, topics) : await summariseNewsGemini(items, topics);
    picked = digest.items;
    highlight = digest.highlight;
  } else {
    picked = items.slice(0, 8).map((i) => ({ ...i, summary: i.snippet }));
  }
  const db = await getDb();
  for (const it of picked) {
    await db.insert(schema.newsItems)
      .values({ date, title: it.title, url: it.url, source: it.source, summary: it.summary ?? null })
      .onConflictDoUpdate({ target: schema.newsItems.url, set: { date, summary: it.summary ?? null } });
  }
  if (highlight) {
    await db.insert(schema.newsItems)
      .values({ date, title: "__highlight__", url: `highlight:${date}`, source: "Anvinia", summary: highlight })
      .onConflictDoUpdate({ target: schema.newsItems.url, set: { summary: highlight } });
  }
  return { highlight, count: picked.length };
}

export async function newsFor(date: ISODate) {
  const db = await getDb();
  const rows = await db.select().from(schema.newsItems).where(eq(schema.newsItems.date, date)).orderBy(desc(schema.newsItems.id));
  const h = rows.find((r) => r.title === "__highlight__");
  return { highlight: h?.summary ?? null, items: rows.filter((r) => r.title !== "__highlight__").reverse() };
}

/** Fetches today's news if none has been stored yet. Returns null when news already exists. */
export async function ensureTodayNews(date: ISODate, feeds: string[], topics: string[]) {
  const existing = await newsFor(date);
  if (existing.items.length) return null;
  const r = await refreshNews(date, feeds, topics);
  if (!r.count) throw new Error("No stories could be fetched from the news feeds");
  return r;
}
