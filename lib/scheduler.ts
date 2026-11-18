import "server-only";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { hourBefore, todayIn } from "@/lib/dates";
import { runDailyBriefing } from "@/lib/briefing/run";
import { ensureTodayNews } from "@/lib/modules/insights/news";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { rollSubscriptions } from "@/lib/modules/finance/queries";
import { sendDiscord } from "@/lib/integrations/discord";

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
  const { eq } = await import("drizzle-orm");
  const db = await getDb();
  await db.delete(schema.sentNotifications).where(eq(schema.sentNotifications.key, key));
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

  if (hhmm >= s.briefingTime && (await claim(`briefing:${today}`))) {
    try {
      log.briefing = await runDailyBriefing();
    } catch (e) {
      await release(`briefing:${today}`); // retry on next tick
      log.briefing = { error: (e as Error).message };
    }
  }

  const due = (await habitsWithStats(today)).filter((h) => h.reminderTime && h.dueToday && !h.doneToday && hhmm >= h.reminderTime.slice(0, 5));
  const pinged: string[] = [];
  for (const h of due) {
    if (!(await claim(`habit:${h.id}:${today}`))) continue;
    try {
      await sendDiscord({ content: `⏰ Habit reminder: ${h.emoji} **${h.name}**${h.current ? ` — keep your 🔥 ${h.current}-day streak going!` : ""}${process.env.APP_URL ? `\n${process.env.APP_URL}/habits` : ""}` });
      pinged.push(h.name);
    } catch (e) {
      await release(`habit:${h.id}:${today}`);
      log.habitError = (e as Error).message;
    }
  }
  log.habitReminders = pinged;
  return log;
}
