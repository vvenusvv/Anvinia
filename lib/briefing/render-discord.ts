import { PRESS_RED } from "@/lib/brand";
import { appUrl } from "@/lib/app-url";
import type { DiscordPayload } from "@/lib/integrations/discord";
import type { Briefing } from "./types";
import { cardsDueText, localTime, longDate, money } from "./format";

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const field = (name: string, lines: string[], fallback: string) => ({
  name, value: clip(lines.length ? lines.join("\n") : fallback, 1024), inline: false,
});

export function renderDiscord(b: Briefing, dashboardUrl?: string): DiscordPayload {
  const w = b.weather;
  const fields = [
    field("📅 Today", b.events.map((e) => `\`${e.time ?? "all-day"}\` ${e.title}`), "No events"),
    field("⏰ Tasks", [
      ...b.reminders.map((r) => `• ${r.time ? `\`${r.time}\` ` : ""}${r.title}${r.project ? ` (${r.project})` : ""}${r.overdueSince ? ` (overdue since ${r.overdueSince})` : ""}`),
      ...b.bills.map((x) => `• 💳 ${x.title} — ${money(b, x.amount ?? 0)}`),
    ], "Nothing due"),
    field("💰 Repayments this month", b.repayment ? [
      `Due to date: **${money(b, b.repayment.dueToDate)}** of ${money(b, b.repayment.total)}`,
      `Still to come: ${money(b, b.repayment.upcoming)}`,
    ] : [], "Unavailable"),
    field("📧 Email", b.mail ? [`**${b.mail.count}** unread in Primary`, ...b.mail.top.map((m) => `• **${clip(m.from, 40)}** — ${clip(m.subject, 70)}`)] : [], "Gmail not connected"),
  ];
  if (b.habits.length) fields.push(field("✅ Habits", b.habits.map((h) => `${h.done ? "☑️" : "⬜"} ${h.emoji} ${h.name} · 🔥${h.streak}`), ""));

  const newsLines = (b.news?.items ?? []).map((n) => `• [${clip(n.title, 90)}](${n.url}) — *${n.source}*`);
  const newsEmbed = {
    title: "📰 News highlights",
    description: clip([b.news?.highlight ?? "", "", ...newsLines].join("\n").trim() || "No news collected yet", 4000),
    color: PRESS_RED,
  };

  return {
    embeds: [
      {
        title: `☀️ ${longDate(b)}`,
        url: dashboardUrl,
        description: [
          ...(b.cardsDue > 0 ? [`${cardsDueText(b.cardsDue)}${appUrl() ? ` — ${appUrl()}/knowledge/review` : ""}`] : []),
          `🕐 ${localTime(b)} · ${b.city}`,
          w ? `${w.emoji} **${w.summary}** · ${w.tempNow}°C (${w.tempMin}–${w.tempMax}°C) · 🌧️ ${w.rainChance}%` : "Weather unavailable",
        ].join("\n"),
        color: PRESS_RED,
        fields,
        footer: b.errors.length ? { text: clip(`⚠️ ${b.errors.join(" · ")}`, 2000) } : undefined,
      },
      newsEmbed,
    ],
  };
}
