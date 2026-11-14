"use client";
import { useEffect, useState } from "react";

export function Clock({ timezone, locale }: { timezone: string; locale: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const d = now ?? new Date(0);
  const time = new Intl.DateTimeFormat(locale, { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const secs = new Intl.DateTimeFormat(locale, { timeZone: timezone, second: "2-digit" }).format(d).padStart(2, "0");
  const date = new Intl.DateTimeFormat(locale, { timeZone: timezone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  const tzName = new Intl.DateTimeFormat(locale, { timeZone: timezone, timeZoneName: "long" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value;
  return (
    <div suppressHydrationWarning className={now ? "" : "opacity-0"}>
      <div className="muted text-sm font-medium">{date}</div>
      <div className="tabular mt-1 flex items-baseline gap-1.5">
        <span className="text-5xl font-bold tracking-tight sm:text-6xl">{time}</span>
        <span className="muted text-xl font-semibold">{secs}</span>
      </div>
      <div className="muted mt-1 text-xs">{tzName ?? timezone}</div>
    </div>
  );
}
