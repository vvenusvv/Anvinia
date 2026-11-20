import { desc } from "drizzle-orm";
import { Card, PageHeader, Badge } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { getDb, schema } from "@/lib/db";
import { saveSettings } from "@/app/actions";
import { SendNow } from "./SendNow";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export const dynamic = "force-dynamic";

const INTEGRATIONS: { name: string; env: string[]; note: string }[] = [
  { name: "Discord", env: ["DISCORD_WEBHOOK_URL"], note: "Daily briefing + habit reminders" },
  { name: "Gemini", env: ["GEMINI_API_KEY"], note: "News summaries, weekly trends" },
  { name: "Gmail", env: ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN"], note: "Unread emails" },
  { name: "Apple Calendar", env: ["ICLOUD_USER", "ICLOUD_APP_PASSWORD"], note: "iCloud CalDAV" },
  { name: "Obsidian (GitHub)", env: ["GITHUB_TOKEN", "OBSIDIAN_REPO"], note: "Markdown copy of each briefing" },
  { name: "iOS Shortcuts", env: ["INGEST_TOKEN"], note: "Wallet, Health" },
  { name: "Scheduler", env: ["CRON_SECRET"], note: "cron-job.org every 15 min (GitHub Actions backup)" },
];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function SettingsPage() {
  const s = await getSettings();
  const db = await getDb();
  const recent = await db.select().from(schema.briefings).orderBy(desc(schema.briefings.date)).limit(5);
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Preferences">
          <form action={saveSettings} className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="label">Timezone (IANA)</label><input name="timezone" defaultValue={s.timezone} className="field" placeholder="Europe/London" /></div>
            <div><label className="label">Currency</label><input name="currency" defaultValue={s.currency} className="field" maxLength={3} /></div>
            <div><label className="label">Locale</label><input name="locale" defaultValue={s.locale} className="field" placeholder="en-GB" /></div>
            <div className="col-span-2"><label className="label">City (for display)</label><input name="city" defaultValue={s.city} className="field" /></div>
            <div><label className="label">Latitude</label><input name="latitude" type="number" step="0.0001" defaultValue={s.latitude} className="field" /></div>
            <div><label className="label">Longitude</label><input name="longitude" type="number" step="0.0001" defaultValue={s.longitude} className="field" /></div>
            <div className="col-span-2"><label className="label">Daily briefing time (local)</label><input name="briefingTime" type="time" defaultValue={s.briefingTime} className="field" /></div>
            <div className="col-span-2"><label className="label">News topics (comma separated)</label><input name="newsTopics" defaultValue={s.newsTopics.join(", ")} className="field" /></div>
            <div className="col-span-2"><label className="label">News RSS feeds (one per line)</label><textarea name="newsFeeds" defaultValue={s.newsFeeds.join("\n")} rows={4} className="field" /></div>
            <div><label className="label">Weekly trends day</label>
              <select name="trendsDay" defaultValue={s.trendsDay} className="field">
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </div>
            <div><label className="label">Weekly trends time</label><input name="trendsTime" type="time" step={900} defaultValue={s.trendsTime} className="field" /></div>
            <div className="col-span-2"><label className="label">Trends RSS feeds (one per line, empty = off)</label><textarea name="trendsFeeds" defaultValue={s.trendsFeeds.join("\n")} rows={4} className="field" /></div>
            <button className="btn col-span-2">Save</button>
          </form>
        </Card>
        <div className="space-y-4">
          <Card title="Appearance">
            <ThemeSwitch className="flex w-full" />
            <p className="muted mt-2 text-xs">Saved on this device only. System follows your device&apos;s light or dark setting.</p>
          </Card>
          <Card title="Daily briefing">
            <SendNow />
            <div className="mt-4">
              <div className="label">Recent</div>
              <ul className="divide-hair text-sm">
                {recent.map((b) => (
                  <li key={b.id} className="flex items-center justify-between py-1.5">
                    <details className="min-w-0 flex-1">
                      <summary>{b.date}</summary>
                      <pre className="muted mt-2 max-h-72 overflow-auto text-xs whitespace-pre-wrap">{b.markdown}</pre>
                    </details>
                    {b.sentAt ? <Badge tone="good">sent</Badge> : <Badge tone="warn">not sent</Badge>}
                  </li>
                ))}
                {!recent.length && <li className="muted py-2 text-xs">No briefings yet</li>}
              </ul>
            </div>
          </Card>
          <Card title="Integrations">
            <ul className="divide-hair text-sm">
              {INTEGRATIONS.map((i) => {
                const ok = i.env.every((e) => process.env[e]);
                return (
                  <li key={i.name} className="flex items-center justify-between gap-2 py-2">
                    <span><span className="font-medium">{i.name}</span><span className="muted block text-xs">{i.note}</span></span>
                    {ok ? <Badge tone="good">connected</Badge> : <Badge tone="warn">set {i.env.filter((e) => !process.env[e]).join(", ")}</Badge>}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
