import type { Briefing } from "./types";
import { cardsDueText, localTime, longDate, money } from "./format";
import { appUrl } from "@/lib/app-url";

const esc = (s: string) => s.replace(/([\[\]])/g, "\\$1");
const yamlStr = (s: string) => JSON.stringify(s);

/** Obsidian-friendly Markdown with YAML front-matter (usable from Dataview). */
export function renderMarkdown(b: Briefing): string {
  const L: string[] = [];
  L.push("---");
  L.push(`date: ${b.date}`);
  L.push("type: daily-briefing");
  L.push(`generated: ${b.generatedAt}`);
  if (b.weather) L.push(`weather: ${yamlStr(`${b.weather.summary}, ${b.weather.tempMin}–${b.weather.tempMax}°C`)}`);
  if (b.repayment) L.push(`repayment_month_total: ${b.repayment.total}`, `repayment_due_to_date: ${b.repayment.dueToDate}`);
  if (b.mail) L.push(`unread_emails: ${b.mail.count}`);
  L.push("tags: [briefing]");
  L.push("---", "");
  L.push(`# Daily Briefing — ${longDate(b)}`, "");
  L.push(`> Generated at ${localTime(b)} · ${b.city}`, "");

  L.push("## 🌤️ Weather");
  if (b.weather) {
    const w = b.weather;
    L.push(`${w.emoji} **${w.summary}** · now ${w.tempNow}°C · ${w.tempMin}–${w.tempMax}°C · rain ${w.rainChance}%`);
  } else L.push("_Unavailable_");
  L.push("");

  L.push("## 📅 Today");
  if (!b.events.length) L.push("_No events_");
  for (const e of b.events) L.push(`- ${e.time ? `**${e.time}** ` : "**All day** "}${e.title}${e.detail ? ` _(${e.detail})_` : ""}`);
  L.push("");

  L.push("## ⏰ Tasks");
  if (!b.reminders.length) L.push("_Nothing due_");
  for (const r of b.reminders) L.push(`- [ ] ${r.time ? `${r.time} ` : ""}${r.title}${r.project ? ` (${r.project})` : ""}${r.overdueSince ? ` (overdue since ${r.overdueSince})` : ""}`);
  for (const bill of b.bills) L.push(`- [ ] 💳 ${bill.title} — ${money(b, bill.amount ?? 0)}`);
  L.push("");

  L.push("## 💰 Repayments this month");
  if (b.repayment) {
    L.push(`| Total this month | Due to date | Still to come |`, `|---:|---:|---:|`);
    L.push(`| ${money(b, b.repayment.total)} | ${money(b, b.repayment.dueToDate)} | ${money(b, b.repayment.upcoming)} |`);
  } else L.push("_Unavailable_");
  L.push("");

  if (b.habits.length) {
    L.push("## ✅ Habits");
    for (const h of b.habits) L.push(`- [${h.done ? "x" : " "}] ${h.emoji} ${h.name} · 🔥 ${h.streak}`);
    L.push("");
  }

  if (b.cardsDue > 0) {
    const url = appUrl();
    L.push(`${cardsDueText(b.cardsDue)}${url ? ` — ${url}/knowledge/review` : ""}`, "");
  }

  L.push("## 📰 News");
  if (b.news?.highlight) L.push(b.news.highlight, "");
  if (!b.news?.items.length) L.push("_No news collected yet_");
  for (const n of b.news?.items ?? []) {
    L.push(`- **[${esc(n.title)}](${n.url})** — _${n.source}_${n.summary ? `  \n  ${n.summary}` : ""}`);
  }
  L.push("");

  L.push("## 📧 Email");
  if (!b.mail) L.push("_Gmail not connected_");
  else {
    L.push(`**${b.mail.count}** unread in Primary`);
    for (const m of b.mail.top) L.push(`- **${m.from}** — ${m.subject}`);
  }
  L.push("");

  if (b.errors.length) {
    L.push("> [!warning] Some sections failed", ...b.errors.map((e) => `> - ${e}`), "");
  }
  return L.join("\n");
}
