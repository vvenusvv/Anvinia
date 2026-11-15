// Apple Calendar via iCloud CalDAV (needs an app-specific password from appleid.apple.com).
export type CalEvent = { title: string; start: string; end?: string; allDay: boolean; calendar: string; location?: string };

export function caldavConfigured() {
  return Boolean(process.env.ICLOUD_USER && process.env.ICLOUD_APP_PASSWORD);
}

/** Unfold ICS lines and read the first value of a property from a VEVENT block. */
function prop(block: string, name: string): { value: string; params: string } | undefined {
  const m = block.match(new RegExp(`^${name}((?:;[^:\\r\\n]*)?):(.*)$`, "m"));
  return m ? { params: m[1], value: m[2].trim() } : undefined;
}

/** Convert an ICS DATE / DATE-TIME into an ISO string. Floating and TZID times are treated as wall-clock in `tz`. */
export function icsToIso(value: string, params: string, tz: string): { iso: string; allDay: boolean } {
  if (/VALUE=DATE(?!-)/.test(params) || /^\d{8}$/.test(value)) {
    return { iso: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`, allDay: true };
  }
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return { iso: value, allDay: false };
  const [, y, mo, d, h, mi, s, z] = m;
  if (z) return { iso: `${y}-${mo}-${d}T${h}:${mi}:${s}Z`, allDay: false };
  const zone = params.match(/TZID=([^;:]+)/)?.[1] ?? tz;
  return { iso: wallClockToUtc(+y, +mo, +d, +h, +mi, +s, zone), allDay: false };
}

function wallClockToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, zone: string): string {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(guess));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asZone = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return new Date(guess - (asZone - guess)).toISOString();
  } catch {
    return new Date(guess).toISOString();
  }
}

export function parseIcsEvents(ics: string, calendar: string, tz: string): CalEvent[] {
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1).map((b) => b.split("END:VEVENT")[0]);
  const out: CalEvent[] = [];
  for (const b of blocks) {
    const start = prop(b, "DTSTART");
    if (!start) continue;
    const end = prop(b, "DTEND");
    const s = icsToIso(start.value, start.params, tz);
    out.push({
      title: (prop(b, "SUMMARY")?.value ?? "(untitled)").replace(/\\,/g, ",").replace(/\\n/g, " "),
      start: s.iso,
      end: end ? icsToIso(end.value, end.params, tz).iso : undefined,
      allDay: s.allDay,
      calendar,
      location: prop(b, "LOCATION")?.value.replace(/\\,/g, ","),
    });
  }
  return out;
}

export async function getEvents(fromIso: string, toIso: string, tz: string): Promise<CalEvent[]> {
  if (!caldavConfigured()) return [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("iCloud Calendar timed out")), 10_000); });
  try { return await Promise.race([fetchEvents(fromIso, toIso, tz), timeout]); }
  finally { clearTimeout(timer); }
}

async function fetchEvents(fromIso: string, toIso: string, tz: string): Promise<CalEvent[]> {
  const { createDAVClient } = await import("tsdav");
  const client = await createDAVClient({
    serverUrl: "https://caldav.icloud.com",
    credentials: { username: process.env.ICLOUD_USER!, password: process.env.ICLOUD_APP_PASSWORD! },
    authMethod: "Basic",
    defaultAccountType: "caldav",
  });
  const only = process.env.ICLOUD_CALENDARS?.split(",").map((s) => s.trim().toLowerCase());
  const calendars = (await client.fetchCalendars()).filter((c) =>
    c.components?.includes("VEVENT") && (!only || only.includes(String(c.displayName).toLowerCase())),
  );
  const all = await Promise.all(calendars.map(async (cal) => {
    const objs = await client.fetchCalendarObjects({ calendar: cal, timeRange: { start: fromIso, end: toIso }, expand: true });
    return objs.flatMap((o) => (o.data ? parseIcsEvents(o.data, String(cal.displayName ?? "Calendar"), tz) : []));
  }));
  return all.flat()
    .filter((e) => e.start >= fromIso.slice(0, e.allDay ? 10 : 30) && e.start < toIso)
    .sort((a, b) => a.start.localeCompare(b.start));
}
