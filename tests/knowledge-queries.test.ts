import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-kq-"))}`;
const listMarkdown = vi.fn();
vi.mock("@/lib/integrations/github", () => ({ listMarkdown: (...a: unknown[]) => listMarkdown(...a), readFile: vi.fn(), upsertFile: vi.fn() }));

const q = await import("@/lib/modules/knowledge/queries");
const { getDb, schema } = await import("@/lib/db");
const { eq } = await import("drizzle-orm");

const job = (step: string, state: Record<string, unknown> = {}, status = "working") => ({ step, state, status });

describe("progress text", () => {
  it("shows minutes transcribed out of the duration", () => {
    expect(q.progressText(job("transcribe", { nextStart: 1200, durationS: 3480 }))).toBe("transcribing 20/58 min");
    expect(q.progressText(job("transcribe", { nextStart: 2400 }), 3480)).toBe("transcribing 40/58 min");
  });
  it("names the other steps and says waiting before the first run", () => {
    expect(q.progressText(job("upload"))).toBe("uploading audio");
    expect(q.progressText(job("summarise"))).toBe("summarising");
    expect(q.progressText(job("cards"))).toBe("making cards");
    expect(q.progressText(job("fetch", {}, "queued"))).toBe("waiting");
    expect(q.progressText(null)).toBe("waiting");
  });
});

describe("note helpers", () => {
  it("titles a note by its file name", () => {
    expect(q.noteTitle("30 Knowledge/Sleep/Sleep basics.md")).toBe("Sleep basics");
    expect(q.noteFolder("30 Knowledge/Sleep/Sleep basics.md", "30 Knowledge")).toBe("Sleep");
    expect(q.noteFolder("30 Knowledge/Stoicism.md", "30 Knowledge")).toBe("");
  });
  it("counts verdicts and missed points", () => {
    const c = q.countVerdicts({
      claims: [{ text: "a", verdict: "correct", explanation: "" }, { text: "b", verdict: "wrong", explanation: "" }, { text: "c", verdict: "correct", explanation: "" }],
      missed: [{ point: "x" }],
    });
    expect(c).toEqual({ correct: 2, wrong: 1, unsupported: 0, unverified: 0, missed: 1 });
  });
});

describe("labels", () => {
  it("names an untitled link by host and last path part", () => {
    expect(q.sourceTitle({ title: "", url: "https://www.example.com/2026/why-we-forget", kind: "article" })).toBe("example.com · why-we-forget");
    expect(q.sourceTitle({ title: "", url: null, kind: "text" })).toBe("Pasted text");
  });
  it("shortens GitHub errors", () => {
    expect(q.plainError('GitHub 401: {"message":"Bad credentials","status":"401"}')).toBe("GitHub 401: Bad credentials");
    expect(q.plainError("OBSIDIAN_REPO is not set")).toBe("OBSIDIAN_REPO is not set");
  });
});

describe("knowledge page", () => {
  it("shows the vault error instead of throwing", async () => {
    listMarkdown.mockRejectedValueOnce(new Error("OBSIDIAN_REPO is not set"));
    const page = await q.getKnowledgePage();
    expect(page.notesError).toBe("OBSIDIAN_REPO is not set");
    expect(page.notes).toEqual([]);
  });
  it("joins the latest finished check to each note", async () => {
    const db = await getDb();
    await db.insert(schema.noteChecks).values({
      path: "30 Knowledge/A.md", sha: "s", status: "done", checkedAt: new Date("2026-11-26T09:00:00Z"),
      result: { claims: [{ text: "a", verdict: "correct", explanation: "" }], missed: [] },
    });
    await db.insert(schema.noteChecks).values({ path: "30 Knowledge/A.md", sha: "", status: "working" });
    listMarkdown.mockResolvedValueOnce([{ path: "30 Knowledge/A.md", sha: "1" }, { path: "30 Knowledge/B.md", sha: "2" }]);
    const { notes } = await q.getKnowledgePage();
    expect(notes[0]).toMatchObject({ title: "A", checking: true, lastCheck: { counts: { correct: 1 } } });
    expect(notes[1]).toMatchObject({ title: "B", checking: false, lastCheck: null });
  });
});

describe("retry", () => {
  it("re-queues the failed job from its step", async () => {
    const db = await getDb();
    const [s] = await db.insert(schema.knowledgeSources).values({ kind: "podcast", url: "https://x.test/a", status: "failed", error: "boom" }).returning();
    const [j] = await db.insert(schema.knowledgeJobs).values({ kind: "source", refId: s.id, step: "transcribe", status: "failed", attempts: 3, error: "boom", state: { nextStart: 1200 } }).returning();
    expect(await q.requeueSource(s.id)).toEqual({});
    const [j2] = await db.select().from(schema.knowledgeJobs).where(eq(schema.knowledgeJobs.id, j.id));
    expect(j2).toMatchObject({ step: "transcribe", status: "queued", attempts: 0, error: null, lockedUntil: null, state: { nextStart: 1200 } });
    const [s2] = await db.select().from(schema.knowledgeSources).where(eq(schema.knowledgeSources.id, s.id));
    expect(s2).toMatchObject({ status: "queued", error: null });
  });
  it("asks for the file again when a failed PDF kept no bytes", async () => {
    const db = await getDb();
    const [s] = await db.insert(schema.knowledgeSources).values({ kind: "file", title: "Paper", status: "failed", error: "boom" }).returning();
    await db.insert(schema.knowledgeJobs).values({ kind: "source", refId: s.id, step: "transcribe", status: "failed", attempts: 3, state: { pdfB64: null } });
    expect(await q.requeueSource(s.id)).toEqual({ error: "Upload the file again" });
    const page = await q.getKnowledgePage({ notes: false });
    expect(page.sources.find((x) => x.id === s.id)?.needsUpload).toBe(true);
  });
  it("delete removes the source, its jobs and its cards", async () => {
    const db = await getDb();
    const [s] = await db.insert(schema.knowledgeSources).values({ kind: "text", title: "T", transcript: "x" }).returning();
    await db.insert(schema.knowledgeJobs).values({ kind: "source", refId: s.id, step: "summarise" });
    await db.insert(schema.flashcards).values({ sourceId: s.id, front: "f", back: "b", dueOn: "2026-11-30" });
    await q.removeSource(s.id);
    expect(await db.select().from(schema.knowledgeJobs).where(eq(schema.knowledgeJobs.refId, s.id))).toHaveLength(0);
    expect(await db.select().from(schema.flashcards).where(eq(schema.flashcards.sourceId, s.id))).toHaveLength(0);
  });
});
