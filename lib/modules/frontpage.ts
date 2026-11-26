import type { AgendaItem } from "./agenda";

/** The fixed headline on the front page. */
export const HEADLINE = "Eventually it will be good enough, and next time will be even better";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** The paragraph under the headline: today's diary in a few plain sentences. `now` is local HH:MM. */
export function dayDeck({ items, today, now, habitsDone, habitsDue, money }: {
  items: AgendaItem[]; today: string; now: string; habitsDone: number; habitsDue: number; money: (v: number) => string;
}): string {
  const todays = items.filter((i) => i.date === today && !i.card?.paid);
  const events = todays.filter((i) => i.kind === "event").length;
  const tasks = todays.filter((i) => i.kind === "reminder");
  const payments = todays.filter((i) => i.amount != null && i.kind !== "event" && i.kind !== "reminder");
  const out: string[] = [];

  const counts = [events && plural(events, "event"), tasks.length && plural(tasks.length, "task"), payments.length && plural(payments.length, "payment")].filter(Boolean) as string[];
  out.push(counts.length ? `Today: ${list(counts)}.` : "Nothing in the diary today.");

  const next = todays.filter((i) => i.time && i.time >= now).sort((a, b) => a.time!.localeCompare(b.time!))[0];
  if (next) out.push(`Next up: ${next.title} at ${next.time}.`);

  const overdue = tasks.filter((t) => t.overdueSince).length;
  if (overdue) out.push(`${plural(overdue, "task")} ${overdue === 1 ? "is" : "are"} overdue.`);

  const owed = payments.reduce((t, p) => t + (p.amount ?? 0), 0);
  if (owed > 0) out.push(`${money(owed)} goes out today.`);

  if (habitsDue) out.push(habitsDone === habitsDue ? `All ${plural(habitsDue, "habit")} done.` : `${habitsDone} of ${plural(habitsDue, "habit")} done.`);
  return out.join(" ");
}
