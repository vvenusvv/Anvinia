import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-check-"))}`;

const generateJson = vi.fn();
const generateGrounded = vi.fn();
vi.mock("@/lib/integrations/gemini", () => ({
  generateJson: (...a: unknown[]) => generateJson(...a),
  generateGrounded: (...a: unknown[]) => generateGrounded(...a),
}));
const readFile = vi.fn();
const upsertFile = vi.fn(async (..._a: unknown[]) => "ok" as "ok" | "conflict");
vi.mock("@/lib/integrations/github", () => ({ readFile: (...a: unknown[]) => readFile(...a), upsertFile: (...a: unknown[]) => upsertFile(...a) }));
vi.mock("@/lib/integrations/discord", () => ({ sendDiscord: vi.fn(async () => {}) }));

const { startCheck, checkSteps } = await import("@/lib/modules/knowledge/check-steps");
const { STEPS, onJobFailed } = await import("@/lib/modules/knowledge/steps");
const { getDb, schema } = await import("@/lib/db");
const { eq } = await import("drizzle-orm");
type Job = typeof schema.knowledgeJobs.$inferSelect;

const now = new Date();
const job = (refId: number, o: Partial<Job> = {}): Job => ({
  id: 1, kind: "check", refId, step: "read", state: {}, status: "working", attempts: 0,
  lockedUntil: null, error: null, createdAt: now, updatedAt: now, ...o,
});
const getCheck = async (id: number) => (await (await getDb()).select().from(schema.noteChecks).where(eq(schema.noteChecks.id, id)))[0];
const cardsFor = async (p: string) => (await (await getDb()).select().from(schema.flashcards).where(eq(schema.flashcards.notePath, p)));

const YT = "https://www.youtube.com/watch?v=abc123";
const note = (src?: string) => `${src ? `---\nsource: ${src}\n---\n` : ""}Sleep needs 8 hours.\n`;
const card = (n: string) => ({ front: `q${n}`, back: `a${n}` });

/** Runs steps by hand, following `next`, until one returns wait or null. */
async function drive(id: number, from = "read", state: Record<string, unknown> = {}) {
  let step: string | null = from, st = state, last: unknown;
  while (step) {
    const out = (await STEPS.check[step](job(id, { step, state: st }))) as { next?: string | null; state?: Record<string, unknown>; wait?: true };
    last = out;
    if (out.wait) return { out, state: st };
    st = { ...st, ...out.state };
    step = out.next ?? null;
  }
  return { out: last, state: st };
}

beforeEach(() => {
  generateJson.mockReset(); generateGrounded.mockReset(); readFile.mockReset(); upsertFile.mockReset(); upsertFile.mockResolvedValue("ok");
  process.env.OBSIDIAN_REPO = "me/vault";
});

describe("note check", () => {
  it("note with youtube source waits then checks against transcript", async () => {
    const { id } = await startCheck("30 Knowledge/yt.md");
    readFile.mockResolvedValue({ content: note(YT), sha: "sha1" });
    const db = await getDb();
    const [src] = await db.insert(schema.knowledgeSources).values({ kind: "youtube", url: YT, status: "working" }).returning();
    const r1 = await drive(id);
    expect(r1.out).toEqual({ wait: true });
    expect((await getCheck(id))).toMatchObject({ mode: "source", sourceId: src.id, sha: "sha1" });

    await db.update(schema.knowledgeSources).set({ status: "ready", transcript: "Adults need seven to nine hours of sleep." }).where(eq(schema.knowledgeSources.id, src.id));
    generateJson.mockResolvedValueOnce({
      claims: [{ text: "8 hours", verdict: "correct", explanation: "ok", quote: "seven to nine hours of sleep", card: card("1") }, { text: "bad", verdict: "correct", explanation: "x", quote: "not in transcript" }],
      missed: [{ point: "naps", card: card("2") }],
    });
    await drive(id, "waitSource", r1.state);
    const c = await getCheck(id);
    expect(c.status).toBe("done");
    expect(c.checkedAt).not.toBeNull();
    const res = c.result as { claims: { verdict: string }[] };
    expect(res.claims.map((x) => x.verdict)).toEqual(["correct", "unsupported"]);
    expect(generateJson.mock.calls[0][3]).toEqual({ timeoutS: 240 });
    expect((await cardsFor("30 Knowledge/yt.md")).length).toBe(2);
    expect(upsertFile).toHaveBeenCalledWith("30 Knowledge/yt.md", expect.stringMatching(/^---\nsource: .*\nchecked: \d{4}-\d\d-\d\d\n---\n/), "Anvinia: checked note", "sha1");
  });

  it("note without source uses search mode", async () => {
    const { id } = await startCheck("30 Knowledge/plain.md");
    readFile.mockResolvedValue({ content: note(), sha: "s2" });
    generateGrounded.mockResolvedValue({ text: "grounded", urls: [{ title: "T", url: "https://a.example/x" }] });
    generateJson.mockResolvedValueOnce({
      claims: [{ text: "8h", verdict: "wrong", explanation: "7-9", links: [0, 5], card: card("w") }, { text: "z", verdict: "correct", explanation: "", links: [] }],
      missed: [{ point: "ignored" }],
    });
    await drive(id);
    const c = await getCheck(id);
    expect(c.mode).toBe("search");
    const res = c.result as { claims: { verdict: string; links: unknown[] }[]; missed: unknown[] };
    expect(res.claims.map((x) => x.verdict)).toEqual(["wrong", "unverified"]);
    expect(res.claims[0].links).toEqual([{ title: "T", url: "https://a.example/x" }]);
    expect(res.missed).toEqual([]);
    expect(generateGrounded.mock.calls[0][2]).toEqual({ timeoutS: 240 });
  });

  it("failed source falls back to search", async () => {
    const url = "https://www.youtube.com/watch?v=failed1";
    const db = await getDb();
    const [src] = await db.insert(schema.knowledgeSources).values({ kind: "youtube", url, status: "failed", error: "no captions" }).returning();
    const { id } = await startCheck("30 Knowledge/f.md");
    await db.update(schema.noteChecks).set({ sourceId: src.id, mode: "source" }).where(eq(schema.noteChecks.id, id));
    generateGrounded.mockResolvedValue({ text: "g", urls: [] });
    generateJson.mockResolvedValueOnce({ claims: [], missed: [] });
    await drive(id, "waitSource", { content: note(url), sha: "s3" });
    const c = await getCheck(id);
    expect(c.mode).toBe("search");
    expect((c.result as { sourceNote: string }).sourceNote).toBe("Couldn't fetch the source (no captions), so this was checked with a web search instead");
    expect(c.status).toBe("done");
  });

  it("stops waiting after two hours", async () => {
    const db = await getDb();
    const [src] = await db.insert(schema.knowledgeSources).values({ kind: "youtube", url: "https://www.youtube.com/watch?v=slow1", status: "working" }).returning();
    const { id } = await startCheck("30 Knowledge/slow.md");
    await db.update(schema.noteChecks).set({ sourceId: src.id, mode: "source", createdAt: new Date(Date.now() - 3 * 3600_000) }).where(eq(schema.noteChecks.id, id));
    const out = await STEPS.check.waitSource(job(id, { step: "waitSource" }));
    expect(out).toMatchObject({ next: "verify" });
    expect((await getCheck(id)).mode).toBe("search");
  });

  it("recheck replaces unreviewed cards only", async () => {
    const p = "30 Knowledge/re.md";
    const db = await getDb();
    const [old] = await db.insert(schema.noteChecks).values({ path: p, sha: "o" }).returning();
    await db.insert(schema.flashcards).values([
      { front: "old-new", back: "b", notePath: p, checkId: old.id, dueOn: "2026-12-01" },
      { front: "old-reviewed", back: "b", notePath: p, checkId: old.id, dueOn: "2026-12-01", lastReviewedOn: "2026-11-25", step: 1 },
    ]);
    const { id } = await startCheck(p);
    readFile.mockResolvedValue({ content: note(), sha: "s4" });
    generateGrounded.mockResolvedValue({ text: "g", urls: [{ title: "T", url: "https://a.example" }] });
    generateJson.mockResolvedValueOnce({ claims: [{ text: "c", verdict: "wrong", explanation: "", links: [0], card: card("n") }], missed: [] });
    await drive(id);
    expect((await cardsFor(p)).map((c) => c.front).sort()).toEqual(["old-reviewed", "qn"]);
  });

  it("conflict on mark keeps result", async () => {
    const { id } = await startCheck("30 Knowledge/c.md");
    readFile.mockResolvedValue({ content: note(), sha: "s5" });
    generateGrounded.mockResolvedValue({ text: "g", urls: [{ title: "T", url: "https://a.example" }] });
    generateJson.mockResolvedValueOnce({ claims: [{ text: "c", verdict: "correct", explanation: "e", links: [0] }], missed: [] });
    upsertFile.mockResolvedValueOnce("conflict");
    await drive(id);
    const c = await getCheck(id);
    expect(c.status).toBe("done");
    expect(c.result).toMatchObject({ markSkipped: true, claims: [{ verdict: "correct" }] });
  });

  it("skips marking without OBSIDIAN_REPO and marks failed jobs", async () => {
    delete process.env.OBSIDIAN_REPO;
    const { id } = await startCheck("30 Knowledge/n.md");
    await getDb().then((db) => db.update(schema.noteChecks).set({ mode: "search", result: { claims: [], missed: [] } }).where(eq(schema.noteChecks.id, id)));
    await checkSteps.mark(job(id, { state: { content: "x", sha: "s" } }));
    expect(upsertFile).not.toHaveBeenCalled();
    expect((await getCheck(id)).result).toMatchObject({ markSkipped: true });
    await onJobFailed(job(id, { error: "boom", status: "failed" }));
    expect(await getCheck(id)).toMatchObject({ status: "failed" });
    expect((await getCheck(id)).result).toMatchObject({ error: "boom" });
  });

  it("mark error keeps the finished result", async () => {
    const { id } = await startCheck("30 Knowledge/e.md");
    await (await getDb()).update(schema.noteChecks).set({ mode: "search", result: { claims: [{ text: "c", verdict: "correct", explanation: "" }], missed: [] } }).where(eq(schema.noteChecks.id, id));
    upsertFile.mockRejectedValueOnce(new Error("GitHub 502"));
    await checkSteps.mark(job(id, { state: { content: "x", sha: "s" } }));
    const c = await getCheck(id);
    expect(c.status).toBe("done");
    expect(c.result).toMatchObject({ markSkipped: true, markError: "GitHub 502", claims: [{ verdict: "correct" }] });
  });

  it("failCheck keeps an existing result", async () => {
    const { id } = await startCheck("30 Knowledge/k.md");
    await (await getDb()).update(schema.noteChecks).set({ result: { claims: [{ text: "c", verdict: "correct", explanation: "" }], missed: [] } }).where(eq(schema.noteChecks.id, id));
    await onJobFailed(job(id, { error: "boom", status: "failed" }));
    expect((await getCheck(id)).result).toMatchObject({ error: "boom", claims: [{ text: "c" }] });
  });

  it("existing failed source is not re-queued; goes to search with a note", async () => {
    const url = "https://www.youtube.com/watch?v=oldfail";
    const db = await getDb();
    const [src] = await db.insert(schema.knowledgeSources).values({ kind: "youtube", url, status: "failed", error: "no captions" }).returning();
    const { id } = await startCheck("30 Knowledge/rf.md");
    const jobsBefore = (await db.select().from(schema.knowledgeJobs).where(eq(schema.knowledgeJobs.kind, "source"))).length;
    readFile.mockResolvedValue({ content: note(url), sha: "s6" });
    const out = await checkSteps.read(job(id));
    expect(out).toMatchObject({ next: "verify", state: { sourceNote: "Couldn't fetch the source (no captions), so this was checked with a web search instead" } });
    expect(await getCheck(id)).toMatchObject({ mode: "search", sourceId: src.id });
    expect((await db.select().from(schema.knowledgeJobs).where(eq(schema.knowledgeJobs.kind, "source"))).length).toBe(jobsBefore);
    expect((await db.select().from(schema.knowledgeSources).where(eq(schema.knowledgeSources.id, src.id)))[0].status).toBe("failed");
  });

  it("ready source with empty transcript falls back to search", async () => {
    const db = await getDb();
    const [src] = await db.insert(schema.knowledgeSources).values({ kind: "youtube", url: "https://www.youtube.com/watch?v=empty1", status: "ready" }).returning();
    const { id } = await startCheck("30 Knowledge/em.md");
    await db.update(schema.noteChecks).set({ sourceId: src.id, mode: "source" }).where(eq(schema.noteChecks.id, id));
    generateGrounded.mockResolvedValue({ text: "g", urls: [] });
    generateJson.mockResolvedValueOnce({ claims: [], missed: [] });
    await drive(id, "verify", { content: note(), sha: "s7" });
    const c = await getCheck(id);
    expect(c.mode).toBe("search");
    expect((c.result as { sourceNote: string }).sourceNote).toBe("The source had no text, so this was checked with a web search instead");
  });
});
