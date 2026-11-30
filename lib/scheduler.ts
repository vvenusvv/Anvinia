import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { hourBefore, isoWeek, todayIn, trendsDue } from "@/lib/dates";
import { runDailyBriefing } from "@/lib/briefing/run";
import { ensureTodayNews } from "@/lib/modules/insights/news";
import { collectTrendItems, runWeeklyTrends } from "@/lib/modules/insights/trends";
import { geminiConfigured } from "@/lib/integrations/gemini";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { rollSubscriptions } from "@/lib/modules/finance/queries";
import { sendDiscord } from "@/lib/integrations/discord";
import { PRESS_RED } from "@/lib/brand";
import { hasOpenJob, kickWorker } from "@/lib/modules/knowledge/jobs";

export function localHHMM(tz: string, now = new Date()) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

/** Claims a once-only key. Returns false if it was already claimed. */
async function claim(key: string) {
  const db = await getDb();
  const rows = await db.insert(schema.sentNotifications).values({ key }).onConflictDoNothing().returning();
  return rows.length > 0;
}

async function release(key: string) {
  const db = await getDb();
  await db.delete(schema.sentNotifications).where(eq(schema.sentNotifications.key, key));
}

/** After Discord failed to deliver, frees `key` for the next tick, up to `tries` attempts in all. */
async function retryLater(key: string, r: { results?: Record<string, string> }, tries = 3) {
  const sent = r.results?.discord;
  if (!process.env.DISCORD_WEBHOOK_URL || !sent || sent === "sent") return;
  for (let n = 1; n <= tries; n++) {
    if (await claim(`${key}:try${n}`)) { if (n < tries) await release(key); return; }
  }
}

/** Called every 15 minutes by cron-job.org (GitHub Actions is a backup). Everything it does is idempotent per day. */
export async function tick(now = new Date()) {
  const s = await getSettings();
  const today = todayIn(s.timezone, now);
  const hhmm = localHHMM(s.timezone, now);
  const log: Record<string, unknown> = { today, localTime: hhmm };

  await rollSubscriptions(today);

  // News: fetched an hour before the briefing, so it's fresh and a slow Gemini call can retry in time.
  if (hhmm >= hourBefore(s.briefingTime) && (await claim(`news:${today}`))) {
    try {
      log.news = (await ensureTodayNews(today, s.newsFeeds, s.newsTopics)) ?? "already fetched";
    } catch (e) {
      await release(`news:${today}`); // retry on the next tick
      log.news = { error: (e as Error).message };
    }
  }

  // Weekly trends: collect feed items once a day; summarise once per ISO week at the chosen day and time.
  const trends: Record<string, unknown> = {};
  if (s.trendsFeeds.length && (await claim(`trends-collect:${today}`))) {
    try { trends.collect = await collectTrendItems(today, s.trendsFeeds); }
    catch (e) { await release(`trends-collect:${today}`); trends.collect = { error: (e as Error).message }; }
  }
  if (hhmm >= s.briefingTime && (await claim(`briefing:${today}`))) {
    try {
      const r = await runDailyBriefing();
      log.briefing = r;
      await retryLater(`briefing:${today}`, r);
    } catch (e) {
      await release(`briefing:${today}`); // retry on next tick
      log.briefing = { error: (e as Error).message };
    }
  }

  // Weekly summary waits for a tick that did no other slow work (collect, news, briefing): Gemini's 40 s plus those
  // could pass the 60 s limit, and a killed run never releases its claim (the week would be lost).
  const weekKey = `trends:${isoWeek(today)}`;
  if (!trends.collect && !log.news && !log.briefing && trendsDue(s, today, hhmm) && geminiConfigured() && (await claim(weekKey))) {
    try { // today's items were collected on an earlier tick
      const r = await runWeeklyTrends(today, []);
      trends.weekly = r;
      await retryLater(weekKey, r);
    }
    catch (e) { await release(weekKey); trends.weekly = { error: (e as Error).message }; }
  }
  if (Object.keys(trends).length) log.trends = trends;

  const due = (await habitsWithStats(today)).filter((h) => h.reminderTime && h.dueToday && !h.doneToday && hhmm >= h.reminderTime.slice(0, 5));
  const pinged: string[] = [];
  for (const h of due) {
    if (!(await claim(`habit:${h.id}:${today}`))) continue;
    try {
      // Sent as an embed so it carries the press red (as on the daily briefing); plain text has no colour bar.
      await sendDiscord({ embeds: [{ description: `⏰ Habit reminder: ${h.emoji} **${h.name}**${h.current ? ` — keep your 🔥 ${h.current}-day streak going!` : ""}${process.env.APP_URL ? `\n${process.env.APP_URL}/habits` : ""}`, color: PRESS_RED }] });
      pinged.push(h.name);
    } catch (e) {
      await release(`habit:${h.id}:${today}`);
      log.habitError = (e as Error).message;
    }
  }
  log.habitReminders = pinged;

  // Knowledge jobs: a stalled or waiting job gets another worker run.
  try { if (await hasOpenJob(now)) { log.knowledge = "poked"; kickWorker(); } }
  catch (e) { log.knowledge = { error: e instanceof Error ? e.message : String(e) }; }
  return log;
}
