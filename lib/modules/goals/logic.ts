import type { ISODate } from "@/lib/dates";

export type GoalState = { target: number | null; progress: number; done: boolean; doneAt: string | null };

/** Keeps a count goal's done flag and tick date in line with its progress. Plain goals are untouched. */
export function normaliseGoal(g: GoalState, today: ISODate): GoalState {
  if (g.target == null) return g;
  const done = g.progress >= g.target;
  return { ...g, done, doneAt: done ? (g.done && g.doneAt ? g.doneAt : today) : null };
}

/** Adds or removes one from a count goal, clamped to 0..target. */
export function stepGoal(g: GoalState, delta: 1 | -1, today: ISODate): GoalState {
  if (g.target == null) return g;
  const progress = Math.min(g.target, Math.max(0, g.progress + delta));
  return normaliseGoal({ ...g, progress }, today);
}

/** Current year first, then future years, then past years (newest first), then Long-term. */
export function groupGoals<T extends { year: number | null }>(goals: T[], currentYear: number) {
  const years = [...new Set([currentYear, ...goals.map((g) => g.year).filter((y): y is number => y != null)])];
  const rank = (y: number) => (y === currentYear ? 0 : y > currentYear ? 1 : 2);
  years.sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b - a : a - b));
  return [
    ...years.map((y) => ({ label: String(y), year: y as number | null, goals: goals.filter((g) => g.year === y) })),
    { label: "Long-term", year: null as number | null, goals: goals.filter((g) => g.year == null) },
  ];
}

/** Applies an edited target: progress is capped at the new target (0 for plain goals), then normalised. */
export function editGoalTarget(g: GoalState, target: number | null, today: ISODate): GoalState {
  const progress = target == null ? 0 : Math.min(g.progress, target);
  const { done, doneAt } = g;
  return normaliseGoal({ target, progress, done, doneAt }, today);
}
