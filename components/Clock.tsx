"use client";
import { useEffect, useState } from "react";

export function Clock({ timezone, locale }: { timezone: string; locale: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  // The server does not know the viewer's "now", so the time appears after mount.
  const time = now ? new Intl.DateTimeFormat(locale, { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(now) : "--:--";
  return <time className="tabular text-2xl font-semibold" aria-label={now ? `Time ${time}` : undefined}>{time}</time>;
}
