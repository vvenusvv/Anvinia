import "server-only";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { looseDoneVisible } from "./logic";

export type Task = typeof schema.reminders.$inferSelect;
export type Project = typeof schema.projects.$inferSelect;
export type ProjectWithTasks = Project & { tasks: Task[] };

/** Everything the Projects page shows: open and done projects with their tasks, plus the loose tasks. */
export async function getProjectsPage(): Promise<{ open: ProjectWithTasks[]; done: ProjectWithTasks[]; loose: Task[] }> {
  const db = await getDb();
  const [projects, tasks] = await Promise.all([
    db.select().from(schema.projects).orderBy(asc(schema.projects.createdAt), asc(schema.projects.id)),
    db.select().from(schema.reminders).orderBy(asc(schema.reminders.done), asc(schema.reminders.position), asc(schema.reminders.id)),
  ]);
  const now = new Date();
  const withTasks = projects.map((p) => ({ ...p, tasks: tasks.filter((t) => t.projectId === p.id) }));
  return {
    open: withTasks.filter((p) => !p.done),
    done: withTasks.filter((p) => p.done),
    loose: tasks.filter((t) => t.projectId == null && (!t.done || looseDoneVisible(t.doneAt, now))),
  };
}
