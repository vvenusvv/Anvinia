import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-jobs-"))}`;
const onJobFailed = vi.fn(async () => {});
vi.mock("@/lib/modules/knowledge/steps", () => ({ onJobFailed: (...a: unknown[]) => onJobFailed(...(a as [])) }));

const { advance, claimJob, runOne, enqueue, kickWorker } = await import("@/lib/modules/knowledge/jobs");
const { getDb, schema } = await import("@/lib/db");
const { eq } = await import("drizzle-orm");
type Job = typeof schema.knowledgeJobs.$inferSelect;

const now = new Date("2026-11-20T10:00:00Z");
const job = (o: Partial<Job> = {}): Job => ({
  id: 1, kind: "source", refId: 1, step: "a", state: {}, status: "working", attempts: 0,
  lockedUntil: null, error: null, createdAt: now, updatedAt: now, ...o,
});

describe("advance", () => {
  it("next step resets attempts", () => {
    const r = advance(job({ attempts: 2, state: { a: 1 } }), { next: "b", state: { c: 2 } }, now);
    expect(r).toMatchObject({ step: "b", attempts: 0, state: { a: 1, c: 2 }, lockedUntil: null });
  });
  it("next null marks done", () => {
    expect(advance(job(), { next: null }, now).status).toBe("done");
  });
  // The job passed in is as claimed: its attempts already count this run.
  it("an error does not count twice; the third claimed run's error fails the job", () => {
    const r1 = advance(job({ attempts: 1 }), { error: "x" }, now);
    expect(r1.attempts).toBe(1);
    expect(r1.status).toBeUndefined();
    expect(r1.lockedUntil).toEqual(new Date(now.getTime() + 60_000));
    const r3 = advance(job({ attempts: 3 }), { error: "boom" }, now);
    expect(r3).toMatchObject({ status: "failed", error: "boom", attempts: 3 });
  });
  it("wait undoes the claim's attempt", () => {
    const r = advance(job({ attempts: 1 }), { wait: true }, now);
    expect(r.attempts).toBe(0);
    expect(r.lockedUntil).toEqual(new Date(now.getTime() + 30_000));
  });
  it("expired lease resumes from saved window", async () => {
    let seen: unknown;
    const fn = async (j: Job) => {
      seen = j.state.nextStart;
      return { next: "transcribe", state: { pieces: [...(j.state.pieces as string[]), "p2"], nextStart: 2400 } };
    };
    const j = job({ step: "transcribe", state: { nextStart: 1200, pieces: ["p1"] } });
    const r = advance(j, await fn(j), now);
    expect(seen).toBe(1200);
    expect((r.state as { pieces: string[] }).pieces).toEqual(["p1", "p2"]);
  });
});

describe("db runner", () => {
  it("claims, runs, and finishes a job; reclaims after lease expiry", async () => {
    await enqueue("source", 7, "one");
    const calls: string[] = [];
    const steps = {
      source: {
        one: async () => { calls.push("one"); return { next: "two", state: { k: 1 } }; },
        two: async () => { calls.push("two"); return { next: null }; },
      },
      check: {},
    };
    const a = await runOne(steps);
    expect(a.ran).not.toBeNull();
    expect(a.more).toBe(true);
    await runOne(steps);
    expect(calls).toEqual(["one", "two"]);
    const db = await getDb();
    const rows = await db.select().from(schema.knowledgeJobs);
    expect(rows.find((r) => r.refId === 7)?.status).toBe("done");
    expect((await runOne(steps)).ran).toBeNull();
  }, 60_000);

  it("unknown step is an error outcome and fails after 3", async () => {
    await enqueue("check", 8, "nope");
    for (let i = 0; i < 3; i++) await runOne({ source: {}, check: {} }, new Date(Date.now() + i * 120_000));
    const db = await getDb();
    const rows = await db.select().from(schema.knowledgeJobs);
    const j = rows.find((r) => r.refId === 8)!;
    expect(j.status).toBe("failed");
    expect(j.error).toContain("Unknown step check/nope");
  }, 60_000);

  it("claimJob skips a leased job", async () => {
    await enqueue("source", 9, "x");
    const first = await claimJob(new Date());
    expect(first?.refId).toBe(9);
    expect(await claimJob(new Date())).toBeNull();
  }, 60_000);

  it("backs off from when the step finished, not when it was claimed", async () => {
    await enqueue("source", 10, "slow");
    const start = new Date(Date.now() + 10 * 60_000); // after any earlier leases
    await runOne({ source: { x: async () => ({ next: null }), slow: async () => { await new Promise((r) => setTimeout(r, 200)); throw new Error("late"); } }, check: {} }, start);
    await runOne({ source: { x: async () => ({ next: null }), slow: async () => { await new Promise((r) => setTimeout(r, 200)); throw new Error("late"); } }, check: {} }, start);
    const db = await getDb();
    const j = (await db.select().from(schema.knowledgeJobs)).find((r) => r.refId === 10)!;
    expect(j.lockedUntil!.getTime()).toBeGreaterThanOrEqual(start.getTime() + 200 + 60_000 - 20);
  }, 60_000);

  const fresh = async () => { await (await getDb()).delete(schema.knowledgeJobs); onJobFailed.mockClear(); };
  const rowFor = async (refId: number) => (await (await getDb()).select().from(schema.knowledgeJobs)).find((r) => r.refId === refId)!;

  it("a job claimed 3 times without a write-back fails as timed out", async () => {
    await fresh();
    await enqueue("source", 11, "hang");
    const t0 = Date.now() + 60 * 60_000;
    for (let i = 0; i < 3; i++) expect((await claimJob(new Date(t0 + i * 400_000)))?.refId).toBe(11); // each run "killed"
    const hang = vi.fn(async () => ({ next: null }));
    const r = await runOne({ source: { hang }, check: {} }, new Date(t0 + 3 * 400_000));
    expect(r.ran).toBe((await rowFor(11)).id);
    expect(hang).not.toHaveBeenCalled();
    expect(await rowFor(11)).toMatchObject({ status: "failed", error: "Stopped responding (timed out)", lockedUntil: null });
    expect(onJobFailed).toHaveBeenCalledOnce();
    expect((onJobFailed.mock.calls[0] as unknown as [Job])[0]).toMatchObject({ refId: 11, status: "failed", error: "Stopped responding (timed out)" });
  }, 60_000);

  it("ten waits in a row do not fail the job", async () => {
    await fresh();
    await enqueue("source", 12, "poll");
    const t0 = Date.now() + 2 * 60 * 60_000;
    const poll = vi.fn(async () => ({ wait: true as const }));
    for (let i = 0; i < 10; i++) expect((await runOne({ source: { poll }, check: {} }, new Date(t0 + i * 60_000))).ran).not.toBeNull();
    expect(poll).toHaveBeenCalledTimes(10);
    expect(await rowFor(12)).toMatchObject({ status: "working", attempts: 0, error: null });
    await runOne({ source: { poll: async () => ({ next: null }) }, check: {} }, new Date(t0 + 11 * 60_000));
    expect((await rowFor(12)).status).toBe("done");
    expect(onJobFailed).not.toHaveBeenCalled();
  }, 60_000);

  it("a long chain whose steps each fail twice still finishes (attempts reset on next)", async () => {
    await fresh();
    await enqueue("source", 13, "fetch");
    const chain = ["fetch", "upload", "transcribe", "summarise", "cards", "publish"];
    const tries: Record<string, number> = {};
    const steps = Object.fromEntries(chain.map((name, i) => [name, async () => {
      tries[name] = (tries[name] ?? 0) + 1;
      if (tries[name] < 3) throw new Error(`flaky ${name}`);
      return { next: chain[i + 1] ?? null };
    }]));
    let t = Date.now() + 3 * 60 * 60_000;
    for (let i = 0; i < chain.length * 3; i++, t += 120_000) await runOne({ source: steps, check: {} }, new Date(t));
    expect(await rowFor(13)).toMatchObject({ status: "done", attempts: 0 });
    expect(onJobFailed).not.toHaveBeenCalled();
  }, 60_000);

  it("drops the write-back when another run took over the lease", async () => {
    await fresh();
    await enqueue("source", 14, "slow");
    const t0 = Date.now() + 4 * 60 * 60_000;
    const other = new Date(t0 + 999_000);
    const takeOver = async (j: Job) => {
      await (await getDb()).update(schema.knowledgeJobs).set({ lockedUntil: other, step: "elsewhere" }).where(eq(schema.knowledgeJobs.id, j.id));
    };
    await runOne({ source: { slow: async (j: Job) => { await takeOver(j); return { next: null }; } }, check: {} }, new Date(t0));
    expect(await rowFor(14)).toMatchObject({ status: "working", step: "elsewhere", lockedUntil: other });
    // A failing outcome on a stale lease is dropped too: no failure recorded, no ping.
    await (await getDb()).update(schema.knowledgeJobs).set({ step: "slow", attempts: 2, lockedUntil: null });
    await runOne({ source: { slow: async (j: Job) => { await takeOver(j); throw new Error("boom"); } }, check: {} }, new Date(t0));
    expect(await rowFor(14)).toMatchObject({ status: "working", error: null });
    expect(onJobFailed).not.toHaveBeenCalled();
  }, 60_000);
});

describe("kickWorker", () => {
  it("does not double the slash when APP_URL ends with one", () => {
    const f = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", f);
    const old = process.env.APP_URL;
    process.env.APP_URL = "https://app.test/";
    try {
      kickWorker();
      expect((f.mock.calls[0] as unknown as [string])[0]).toBe("https://app.test/api/knowledge/work");
    } finally {
      if (old === undefined) delete process.env.APP_URL; else process.env.APP_URL = old;
      vi.unstubAllGlobals();
    }
  });
});
