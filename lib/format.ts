export function formatMoney(v: number | string, currency: string, locale: string) {
  const n = typeof v === "string" ? Number(v) : v;
  try { return new Intl.NumberFormat(locale, { style: "currency", currency }).format(n); }
  catch { return `${currency} ${n.toFixed(2)}`; }
}

export function formatDay(iso: string, locale: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}
