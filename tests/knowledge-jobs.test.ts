import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-jobs-"))}`;

const { advance, claimJob, runOne, enqueue } = await import("@/lib/modules/knowledge/jobs");
const { getDb, schema } = await import("@/lib/db");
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
  it("third error fails the job", () => {
    const r1 = advance(job({ attempts: 0 }), { error: "x" }, now);
    expect(r1.attempts).toBe(1);
    expect(r1.lockedUntil).toEqual(new Date(now.getTime() + 60_000));
    const r3 = advance(job({ attempts: 2 }), { error: "boom" }, now);
    expect(r3).toMatchObject({ status: "failed", error: "boom", attempts: 3 });
  });
  it("wait does not count an attempt", () => {
    const r = advance(job({ attempts: 1 }), { wait: true }, now);
    expect(r.attempts).toBeUndefined();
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
});
