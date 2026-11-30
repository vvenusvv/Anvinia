import type { Briefing } from "./types";

export function money(b: Pick<Briefing, "locale" | "currency">, v: number) {
  try { return new Intl.NumberFormat(b.locale, { style: "currency", currency: b.currency }).format(v); }
  catch { return `${b.currency} ${v.toFixed(2)}`; }
}

export function longDate(b: Pick<Briefing, "locale" | "timezone" | "generatedAt">) {
  return new Intl.DateTimeFormat(b.locale, { timeZone: b.timezone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(b.generatedAt));
}

export function localTime(b: Pick<Briefing, "locale" | "timezone" | "generatedAt">) {
  return new Intl.DateTimeFormat(b.locale, { timeZone: b.timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(b.generatedAt));
}

export function cardsDueText(n: number) {
  return `🧠 ${n} ${n === 1 ? "card" : "cards"} due`;
}
