import { addDays, dayOfWeek, type ISODate } from "@/lib/dates";

export type StreakInput = { days: number[]; createdAt?: ISODate };

/**
 * Streaks count consecutive *scheduled* days that were logged. Days the habit
 * isn't scheduled are skipped. Today doesn't break a streak until it's over.
 */
export function streaks(h: StreakInput, logged: Set<ISODate>, today: ISODate) {
  const due = (d: ISODate) => h.days.includes(dayOfWeek(d));
  const doneToday = logged.has(today);

  // Current streak
  let current = 0;
  let d = doneToday ? today : addDays(today, -1);
  for (let guard = 0; guard < 3660; guard++) {
    if (h.createdAt && d < h.createdAt && !logged.has(d)) break;
    if (logged.has(d)) current++;
    else if (due(d)) break;
    d = addDays(d, -1);
  }

  // Best streak
  const sorted = [...logged].sort();
  let best = 0, run = 0;
  if (sorted.length) {
    let cursor = sorted[0];
    while (cursor <= today) {
      if (logged.has(cursor)) { run++; best = Math.max(best, run); }
      else if (due(cursor) && cursor !== today) run = 0;
      cursor = addDays(cursor, 1);
    }
  }
  return { current, best: Math.max(best, current), doneToday, dueToday: due(today) };
}

/** Completion rate over the last `window` scheduled days (excluding today if not yet done). */
export function completionRate(h: StreakInput, logged: Set<ISODate>, today: ISODate, window = 30): number {
  let dueCount = 0, doneCount = 0;
  for (let i = 0; i < window; i++) {
    const d = addDays(today, -i);
    if (h.createdAt && d < h.createdAt) break;
    if (!h.days.includes(dayOfWeek(d))) continue;
    if (i === 0 && !logged.has(d)) continue;
    dueCount++;
    if (logged.has(d)) doneCount++;
  }
  return dueCount ? Math.round((doneCount / dueCount) * 100) : 0;
}
