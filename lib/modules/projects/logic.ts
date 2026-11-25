/** A loose task always shows on the agenda; a project task only when it has a due date and its project is open. */
export function taskOnAgenda(t: { projectId: number | null; projectDone: boolean | null; dueAt: Date | null }): boolean {
  if (t.projectId == null) return true;
  return t.dueAt != null && !t.projectDone;
}

const WEEK_MS = 7 * 24 * 3_600_000;

/** Loose tasks stay listed on the Projects page for a week after they are ticked. */
export function looseDoneVisible(doneAt: Date | null, now: Date): boolean {
  return doneAt != null && now.getTime() - doneAt.getTime() <= WEEK_MS;
}
