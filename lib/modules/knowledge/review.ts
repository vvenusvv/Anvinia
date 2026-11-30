import { addDays } from "@/lib/dates";

export const INTERVALS = [1, 3, 7, 21, 60, 120];
export const NEW_PER_DAY = 15;

/** Step after a review: climbs one rung (capped at the last), or back to 0. */
export function nextStep(step: number, knew: boolean): number {
  return knew ? Math.min(step + 1, INTERVALS.length - 1) : 0;
}

/** Pure: the card's new schedule after a review, or null if it was already reviewed today. */
export function review(
  card: { step: number; lastReviewedOn: string | null },
  knew: boolean,
  today: string,
): { step: number; dueOn: string; lastReviewedOn: string } | null {
  if (card.lastReviewedOn === today) return null;
  const gap = knew ? INTERVALS[Math.min(card.step, INTERVALS.length - 1)] : 1;
  return { step: nextStep(card.step, knew), dueOn: addDays(today, gap), lastReviewedOn: today };
}

/** First due dates for `count` new cards: fills today up to NEW_PER_DAY (counting step-0 cards already due that day), then the following days. */
export function firstDueDates(count: number, newDueByDay: Map<string, number>, today: string): string[] {
  const out: string[] = [];
  let day = today;
  let used = newDueByDay.get(day) ?? 0;
  while (out.length < count) {
    if (used >= NEW_PER_DAY) {
      day = addDays(day, 1);
      used = newDueByDay.get(day) ?? 0;
      continue;
    }
    out.push(day);
    used++;
  }
  return out;
}
