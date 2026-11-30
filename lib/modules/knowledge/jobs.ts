import "server-only";
import { eq, sql } from "drizzle-orm";
import { waitUntil } from "@vercel/functions";
import { getDb, schema } from "@/lib/db";
import { onJobFailed } from "./steps";

export type Job = typeof schema.knowledgeJobs.$inferSelect;
export type StepOutcome = { next: string | null; state?: Record<string, unknown> } | { wait: true };
export type StepFn = (job: Job) => Promise<StepOutcome>;

const LEASE_MS = 280_000, RETRY_MS = 60_000, WAIT_MS = 30_000, MAX_ATTEMPTS = 3;

/** Pure: what to write back to the job after a step ran (or failed). */
export function advance(job: Job, outcome: StepOutcome | { error: string }, now: Date): Partial<Job> {
  if ("error" in outcome) {
    const attempts = job.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) return { attempts, status: "failed", error: outcome.error, lockedUntil: null };
    return { attempts, error: outcome.error, lockedUntil: new Date(now.getTime() + RETRY_MS) };
  }
  if ("wait" in outcome) return { lockedUntil: new Date(now.getTime() + WAIT_MS) };
  const state = { ...job.state, ...outcome.state };
  if (outcome.next === null) return { status: "done", state, attempts: 0, error: null, lockedUntil: null };
  return { step: outcome.next, state, attempts: 0, error: null, lockedUntil: null };
}

/** Leases the oldest open, unleased job (safe against concurrent workers). */
export async function claimJob(now: Date): Promise<Job | null> {
  const db = await getDb();
  const until = new Date(now.getTime() + LEASE_MS).toISOString();
  const res = await db.execute(sql`
    UPDATE knowledge_jobs SET locked_until = ${until}::timestamptz, status = 'working', updated_at = ${now.toISOString()}::timestamptz
    WHERE id = (
      SELECT id FROM knowledge_jobs
      WHERE status IN ('queued','working') AND (locked_until IS NULL OR locked_until < ${now.toISOString()}::timestamptz)
      ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
    ) RETURNING id`);
  const rows = (Array.isArray(res) ? res : (res as { rows: { id: number }[] }).rows) as { id: number }[];
  if (!rows.length) return null;
  const [job] = await db.select().from(schema.knowledgeJobs).where(eq(schema.knowledgeJobs.id, rows[0].id));
  return job ?? null;
}

/** True when an open job exists whose lease is free. */
export async function hasOpenJob(now = new Date()): Promise<boolean> {
  const db = await getDb();
  const res = await db.execute(sql`
    SELECT 1 FROM knowledge_jobs
    WHERE status IN ('queued','working') AND (locked_until IS NULL OR locked_until < ${now.toISOString()}::timestamptz) LIMIT 1`);
  const rows = Array.isArray(res) ? res : (res as { rows: unknown[] }).rows;
  return rows.length > 0;
}

export async function runOne(steps: Record<string, Record<string, StepFn>>, now = new Date()): Promise<{ ran: number | null; more: boolean }> {
  const job = await claimJob(now);
  if (!job) return { ran: null, more: false };
  const startedAt = Date.now();
  const fn = steps[job.kind]?.[job.step];
  let outcome: StepOutcome | { error: string };
  if (!fn) outcome = { error: `Unknown step ${job.kind}/${job.step}` };
  else {
    try { outcome = await fn(job); } catch (e) { outcome = { error: e instanceof Error ? e.message : String(e) }; }
  }
  // The step may have run for minutes: back off and re-check from when it finished, not when it was claimed.
  const finished = new Date(now.getTime() + (Date.now() - startedAt));
  const patch = advance(job, outcome, finished);
  const db = await getDb();
  await db.update(schema.knowledgeJobs).set({ ...patch, updatedAt: finished }).where(eq(schema.knowledgeJobs.id, job.id));
  if (patch.status === "failed") {
    try { await onJobFailed({ ...job, ...patch } as Job); } catch { /* the job is already marked failed */ }
  }
  return { ran: job.id, more: await hasOpenJob(finished) };
}

export async function enqueue(kind: "source" | "check", refId: number, step: string, state: Record<string, unknown> = {}): Promise<void> {
  const db = await getDb();
  await db.insert(schema.knowledgeJobs).values({ kind, refId, step, state });
  kickWorker();
}

/** Asks the worker route to run the next job in a fresh invocation. No-op without APP_URL. */
export function kickWorker(): void {
  const base = process.env.APP_URL;
  if (!base) return;
  waitUntil(fetch(`${base}/api/knowledge/work`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
  }).catch(() => {}));
}
