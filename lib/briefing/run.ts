import "server-only";
import { getDb, schema } from "@/lib/db";
import { sendDiscord } from "@/lib/integrations/discord";
import { upsertFile } from "@/lib/integrations/github";
import { composeBriefing } from "./compose";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { ensureTodayNews } from "@/lib/modules/insights/news";
import { renderDiscord } from "./render-discord";
import { renderMarkdown } from "./render-md";

export async function runDailyBriefing({ dry = false } = {}) {
  // Make sure today's news exists (e.g. when the briefing is triggered by hand).
  if (!dry) {
    const s = await getSettings();
    await ensureTodayNews(todayIn(s.timezone), s.newsFeeds, s.newsTopics).catch(() => null);
  }
  const b = await composeBriefing();
  const markdown = renderMarkdown(b);
  const discord = renderDiscord(b, process.env.APP_URL);
  if (dry) return { dry: true, briefing: b, markdown, discord };

  const results: Record<string, string> = {};
  const db = await getDb();
  await db.insert(schema.briefings).values({ date: b.date, markdown })
    .onConflictDoUpdate({ target: schema.briefings.date, set: { markdown } });
  results.saved = "ok";

  try { await sendDiscord(discord); results.discord = "sent"; } catch (e) { results.discord = (e as Error).message; }
  if (process.env.OBSIDIAN_REPO) {
    const folder = process.env.OBSIDIAN_FOLDER ?? "Daily Briefings";
    try { await upsertFile(`${folder}/${b.date}.md`, markdown, `Daily briefing ${b.date}`); results.obsidian = "committed"; }
    catch (e) { results.obsidian = (e as Error).message; }
  } else results.obsidian = "skipped (OBSIDIAN_REPO not set)";

  const { eq } = await import("drizzle-orm");
  await db.update(schema.briefings)
    .set(results.discord === "sent" ? { sentAt: new Date(), deliveryError: null } : { deliveryError: results.discord })
    .where(eq(schema.briefings.date, b.date));
  return { dry: false, date: b.date, results };
}
