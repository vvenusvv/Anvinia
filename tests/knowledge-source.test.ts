import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-source-"))}`;

const generateJson = vi.fn();
vi.mock("@/lib/integrations/gemini", () => ({ generateJson: (...a: unknown[]) => generateJson(...a) }));
const sendDiscord = vi.fn(async () => {});
vi.mock("@/lib/integrations/discord", () => ({ sendDiscord: (...a: unknown[]) => sendDiscord(...(a as [])) }));
const upsertFile = vi.fn(async () => "ok" as const);
vi.mock("@/lib/integrations/github", () => ({ upsertFile: (...a: unknown[]) => upsertFile(...(a as [])) }));
const lookupEpisode = vi.fn();
vi.mock("@/lib/integrations/apple-podcasts", async (orig) => ({ ...(await orig<object>()), lookupEpisode: (...a: unknown[]) => lookupEpisode(...a) }));
vi.mock("@/lib/integrations/youtube", () => ({ youtubeTitle: async () => "A YouTube talk" }));
const uploadFromUrl = vi.fn(async () => ({ uri: "files/uri1", name: "files/n1" }));
const fileState = vi.fn(async () => "ACTIVE" as "ACTIVE" | "PROCESSING" | "FAILED");
vi.mock("@/lib/integrations/gemini-files", () => ({ uploadFromUrl: (...a: unknown[]) => uploadFromUrl(...(a as [])), fileState: (...a: unknown[]) => fileState(...(a as [])) }));

const { renderSourceMd, sourcePath } = await import("@/lib/modules/knowledge/render");
const { createSource, sourceSteps } = await import("@/lib/modules/knowledge/source-steps");
const { STEPS, onJobFailed } = await import("@/lib/modules/knowledge/steps");
const { runOne } = await import("@/lib/modules/knowledge/jobs");
const { getDb, schema } = await import("@/lib/db");
const { eq } = await import("drizzle-orm");
type Job = typeof schema.knowledgeJobs.$inferSelect;

const now = new Date("2026-11-20T10:00:00Z");
const job = (o: Partial<Job> = {}): Job => ({
  id: 1, kind: "source", refId: 1, step: "transcribe", state: {}, status: "working", attempts: 0,
  lockedUntil: null, error: null, createdAt: now, updatedAt: now, ...o,
});
async function newSource(o: Partial<typeof schema.knowledgeSources.$inferInsert> = {}) {
  const db = await getDb();
  const [s] = await db.insert(schema.knowledgeSources).values({ kind: "podcast", ...o }).returning();
  return s;
}
const getSource = async (id: number) => (await (await getDb()).select().from(schema.knowledgeSources).where(eq(schema.knowledgeSources.id, id)))[0];

beforeEach(() => {
  generateJson.mockReset(); sendDiscord.mockClear(); upsertFile.mockClear(); uploadFromUrl.mockClear(); fileState.mockReset(); fileState.mockResolvedValue("ACTIVE");
  vi.unstubAllGlobals();
  delete process.env.OBSIDIAN_REPO; delete process.env.DISCORD_WEBHOOK_URL; delete process.env.APP_URL;
});

describe("transcribe", () => {
  const base = { fileUri: "files/uri1", mimeType: "audio/mpeg" };
  it("walks windows to reachedEnd", async () => {
    const s = await newSource({ title: "Ep" });
    generateJson.mockResolvedValueOnce({ text: "one", reachedEnd: false }).mockResolvedValueOnce({ text: "two", reachedEnd: true });
    const r1 = await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, durationS: 7200 } }));
    expect(r1).toMatchObject({ next: "transcribe", state: { nextStart: 1200, pieces: [{ start: 0, text: "one" }] } });
    const st1 = (r1 as { state: Record<string, unknown> }).state;
    const r2 = await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, durationS: 7200, ...st1 } }));
    expect(r2).toMatchObject({ next: "summarise" });
    expect((await getSource(s.id)).transcript).toBe("one\n\ntwo");
    expect(generateJson.mock.calls[0][3]).toEqual({ timeoutS: 240 });
  });
  it("asks for an explicit window", async () => {
    const s = await newSource();
    generateJson.mockResolvedValueOnce({ text: "x", reachedEnd: false });
    await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, nextStart: 1200 } }));
    expect(generateJson.mock.calls[0][1][1].text).toContain("from 20:00 to 40:00");
    generateJson.mockResolvedValueOnce({ text: "y", reachedEnd: false });
    await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, nextStart: 3000 } }));
    expect(generateJson.mock.calls[1][1][1].text).toContain("from 50:00 to 1:10:00");
  });
  it("stops when a later window comes back empty", async () => {
    const s = await newSource();
    generateJson.mockResolvedValueOnce({ text: "one", reachedEnd: false }).mockResolvedValueOnce({ text: "two", reachedEnd: false }).mockResolvedValueOnce({ text: "  ", reachedEnd: false });
    let state: Record<string, unknown> = { ...base };
    let r: { next?: string | null; state?: Record<string, unknown> } = {};
    for (let i = 0; i < 3; i++) {
      r = (await sourceSteps.transcribe(job({ refId: s.id, state }))) as typeof r;
      state = { ...state, ...r.state };
    }
    expect(generateJson).toHaveBeenCalledTimes(3);
    expect(r.next).toBe("summarise");
    expect((await getSource(s.id)).transcript).toBe("one\n\ntwo");
  });
  it("sends YouTube one window at a time, at low resolution", async () => {
    const s = await newSource({ kind: "youtube" });
    const yt = { fileUri: "https://www.youtube.com/watch?v=abc", mimeType: "video/mp4" };
    generateJson.mockResolvedValueOnce({ text: "w2", reachedEnd: false });
    await sourceSteps.transcribe(job({ refId: s.id, state: { ...yt, nextStart: 1200 } }));
    const [, parts, , opts] = generateJson.mock.calls[0];
    expect(parts[0]).toEqual({ fileData: yt, videoMetadata: { startOffset: "1200s", endOffset: "2400s" } });
    expect(opts).toEqual({ timeoutS: 240, generationConfig: { mediaResolution: "MEDIA_RESOLUTION_LOW" } });
  });
  it("YouTube ignores reachedEnd and stops only on an empty later window", async () => {
    const s = await newSource({ kind: "youtube" });
    const yt = { fileUri: "https://www.youtube.com/watch?v=abc", mimeType: "video/mp4" };
    generateJson
      .mockResolvedValueOnce({ text: "one", reachedEnd: true })
      .mockResolvedValueOnce({ text: "two", reachedEnd: true })
      .mockResolvedValueOnce({ text: "", reachedEnd: true });
    let state: Record<string, unknown> = { ...yt };
    const nexts: (string | null | undefined)[] = [];
    for (let i = 0; i < 3; i++) {
      const r = (await sourceSteps.transcribe(job({ refId: s.id, state }))) as { next?: string | null; state?: Record<string, unknown> };
      nexts.push(r.next);
      state = { ...state, ...r.state };
    }
    expect(nexts).toEqual(["transcribe", "transcribe", "summarise"]);
    expect(generateJson.mock.calls[1][1][1].text).toBe("This clip is 20:00 to 40:00 of a longer video. Transcribe all speech in it verbatim. Reply { text, reachedEnd }.");
    expect((await getSource(s.id)).transcript).toBe("one\n\ntwo");
  });
  it("sends uploaded audio without video options", async () => {
    const s = await newSource();
    generateJson.mockResolvedValueOnce({ text: "a", reachedEnd: false });
    await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, nextStart: 1200 } }));
    expect(generateJson.mock.calls[0][1][0]).toEqual({ fileData: base });
    expect(generateJson.mock.calls[0][3]).toEqual({ timeoutS: 240 });
  });
  it("stops at duration", async () => {
    const s = await newSource();
    generateJson.mockResolvedValueOnce({ text: "tail", reachedEnd: false });
    const r = await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, durationS: 1500, nextStart: 1200, pieces: [{ start: 0, text: "head" }] } }));
    expect(r).toMatchObject({ next: "summarise" });
    expect((await getSource(s.id)).transcript).toBe("head\n\ntail");
  });
  it("does not duplicate a window already stored", async () => {
    const s = await newSource();
    generateJson.mockResolvedValueOnce({ text: "again", reachedEnd: true });
    await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, nextStart: 0, pieces: [{ start: 0, text: "first" }] } }));
    expect((await getSource(s.id)).transcript).toBe("first");
  });
  it("sends a PDF inline in one window", async () => {
    const s = await newSource({ kind: "file" });
    generateJson.mockResolvedValueOnce({ text: "pdf text", reachedEnd: true });
    const r = await sourceSteps.transcribe(job({ refId: s.id, state: { pdfB64: "QUJD" } }));
    expect(r).toMatchObject({ next: "summarise" });
    expect(generateJson.mock.calls[0][1][0]).toEqual({ inlineData: { mimeType: "application/pdf", data: "QUJD" } });
    expect((await getSource(s.id)).transcript).toBe("pdf text");
  });
  it("goes back to upload when the uploaded file is older than 47 hours", async () => {
    const s = await newSource();
    const old = new Date(Date.now() - 48 * 3600_000).toISOString();
    const r = await sourceSteps.transcribe(job({ refId: s.id, state: { ...base, audioUrl: "https://x/a.mp3", uploadedAt: old } }));
    expect(r).toMatchObject({ next: "upload", state: { fileUri: null } });
    expect(generateJson).not.toHaveBeenCalled();
  });
});

describe("upload", () => {
  const settle = async <T,>(p: Promise<T>, ms: number) => { await vi.advanceTimersByTimeAsync(ms); return p; };
  it("uploads, then waits while PROCESSING, then moves on when ACTIVE", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
    try {
      const st = { audioUrl: "https://x/a.mp3", mimeType: "audio/mpeg" };
      const r1 = await sourceSteps.upload(job({ step: "upload", state: st }));
      expect(uploadFromUrl).toHaveBeenCalledOnce();
      expect(r1).toMatchObject({ next: "upload", state: { fileUri: "files/uri1", fileName: "files/n1" } });
      const s1 = { ...st, ...(r1 as { state: object }).state };
      fileState.mockResolvedValue("PROCESSING");
      expect(await settle(sourceSteps.upload(job({ step: "upload", state: s1 })), 70_000)).toEqual({ wait: true });
      fileState.mockResolvedValue("ACTIVE");
      expect(await sourceSteps.upload(job({ step: "upload", state: s1 }))).toMatchObject({ next: "transcribe" });
      expect(uploadFromUrl).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });
  it("polls every 5 s for up to a minute before waiting", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
    try {
      const st = { fileUri: "u", fileName: "n", uploadedAt: new Date().toISOString() };
      fileState.mockResolvedValueOnce("PROCESSING").mockResolvedValueOnce("PROCESSING").mockResolvedValueOnce("PROCESSING");
      expect(await settle(sourceSteps.upload(job({ step: "upload", state: st })), 15_000)).toMatchObject({ next: "transcribe" });
      expect(fileState).toHaveBeenCalledTimes(4);
      fileState.mockReset(); fileState.mockResolvedValue("PROCESSING");
      expect(await settle(sourceSteps.upload(job({ step: "upload", state: { ...st, uploadedAt: new Date().toISOString() } })), 70_000)).toEqual({ wait: true });
      expect(fileState.mock.calls.length).toBeGreaterThanOrEqual(12);
      expect(fileState.mock.calls.length).toBeLessThanOrEqual(13);
    } finally { vi.useRealTimers(); }
  });
  it("gives up when Gemini is still PROCESSING 30 minutes after the upload", async () => {
    fileState.mockResolvedValue("PROCESSING");
    const st = { fileUri: "u", fileName: "n", uploadedAt: new Date(Date.now() - 31 * 60_000).toISOString() };
    await expect(sourceSteps.upload(job({ step: "upload", state: st }))).rejects.toThrow("Gemini couldn't process the audio");
  });
  it("re-uploads after 47 hours", async () => {
    const old = new Date(Date.now() - 48 * 3600_000).toISOString();
    await sourceSteps.upload(job({ step: "upload", state: { audioUrl: "https://x/a.mp3", mimeType: "audio/mpeg", fileUri: "old", fileName: "old", uploadedAt: old } }));
    expect(uploadFromUrl).toHaveBeenCalledOnce();
  });
  it("fails when Gemini marks the file FAILED", async () => {
    fileState.mockResolvedValueOnce("FAILED");
    await expect(sourceSteps.upload(job({ step: "upload", state: { fileUri: "u", fileName: "n", uploadedAt: new Date().toISOString() } }))).rejects.toThrow(/process/i);
  });
});

describe("createSource", () => {
  it("same url returns existing source, and re-queues a failed one", async () => {
    const a = await createSource({ url: "https://example.com/post?utm_source=x" });
    const b = await createSource({ url: "https://example.com/post" });
    expect(a).toMatchObject({ status: "queued" });
    expect("id" in a && "id" in b && a.id === b.id).toBe(true);
    const db = await getDb();
    const id = (a as { id: number }).id;
    await db.update(schema.knowledgeSources).set({ status: "failed", error: "boom" }).where(eq(schema.knowledgeSources.id, id));
    const c = await createSource({ url: "https://example.com/post" });
    expect(c).toMatchObject({ id, status: "queued" });
    expect((await getSource(id)).error).toBeNull();
    const jobs = (await db.select().from(schema.knowledgeJobs)).filter((j) => j.refId === id && j.kind === "source");
    expect(jobs.length).toBe(2);
  });
  it("refuses bad input", async () => {
    expect(await createSource({ url: "nope" })).toEqual({ error: "Not a link" });
    expect(await createSource({ text: "short" })).toEqual({ error: "Too short to summarise" });
    expect(await createSource({ file: { name: "a.pdf", type: "application/pdf", bytes: new Uint8Array(4 * 1024 * 1024 + 1) } })).toEqual({ error: "File is over 4 MB — paste the text instead" });
    expect(await createSource({ file: { name: "a.docx", type: "application/msword", bytes: new Uint8Array(10) } })).toEqual({ error: "Upload a PDF, .txt or .md file" });
  });
  it("text and txt files skip fetching and keep their text as the transcript", async () => {
    const text = "word ".repeat(60).trim();
    const t = await createSource({ text, title: "Mine" });
    expect(t).toMatchObject({ title: "Mine", status: "queued" });
    const f = await createSource({ file: { name: "notes.md", type: "", bytes: new TextEncoder().encode(text) } });
    expect(f).toMatchObject({ title: "notes" });
    expect((await getSource((f as { id: number }).id)).transcript).toBe(text);
    expect((await getSource((f as { id: number }).id)).kind).toBe("file");
    expect((await getSource((t as { id: number }).id)).kind).toBe("text");
    const r = await sourceSteps.fetch(job({ step: "fetch", refId: (t as { id: number }).id }));
    expect(r).toMatchObject({ next: "summarise" });
  });
  it("a PDF keeps its bytes in the job state", async () => {
    const p = await createSource({ file: { name: "p.pdf", type: "application/pdf", bytes: new Uint8Array([65, 66, 67]) } });
    const db = await getDb();
    const j = (await db.select().from(schema.knowledgeJobs)).find((x) => x.refId === (p as { id: number }).id && x.kind === "source")!;
    expect(j.state).toMatchObject({ pdfB64: "QUJD" });
    expect(await sourceSteps.fetch(j)).toMatchObject({ next: "transcribe" });
    expect((await getSource((p as { id: number }).id)).kind).toBe("file");
  });
});

describe("fetch", () => {
  it("article with too little text fails with paste hint", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html><title>T</title><body><p>tiny</p></body></html>", { status: 200 })));
    const s = await newSource({ kind: "article", url: "https://example.com/tiny" });
    await expect(sourceSteps.fetch(job({ step: "fetch", refId: s.id }))).rejects.toThrow("Couldn't read this page — paste the text instead");
  });
  it("article with enough text goes to summarise with the transcript set", async () => {
    const body = "<html><title>Big</title><body><p>" + "lorem ipsum ".repeat(100) + "</p></body></html>";
    const f = vi.fn(async () => new Response(body, { status: 200 }));
    vi.stubGlobal("fetch", f);
    const s = await newSource({ kind: "article", url: "https://example.com/big" });
    expect(await sourceSteps.fetch(job({ step: "fetch", refId: s.id }))).toMatchObject({ next: "summarise" });
    const row = await getSource(s.id);
    expect(row.title).toBe("Big");
    expect(row.transcript!.length).toBeGreaterThan(500);
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toHaveProperty("User-Agent");
  });
  it("podcast looks up the episode with the slug and goes to upload", async () => {
    lookupEpisode.mockResolvedValueOnce({ title: "Ep 1", show: "Show", audioUrl: "https://cdn/e.mp3?x=1", durationS: 3000 });
    const s = await newSource({ kind: "podcast", url: "https://podcasts.apple.com/gb/podcast/my-show/id123?i=456" });
    const r = await sourceSteps.fetch(job({ step: "fetch", refId: s.id }));
    expect(lookupEpisode).toHaveBeenCalledWith("123", "456", { slug: "my-show" });
    expect(r).toMatchObject({ next: "upload", state: { audioUrl: "https://cdn/e.mp3?x=1", durationS: 3000, mimeType: "audio/mpeg" } });
    expect((await getSource(s.id)).title).toBe("Ep 1");
  });
  it("youtube goes straight to transcribe using the link as the file", async () => {
    const s = await newSource({ kind: "youtube", url: "https://www.youtube.com/watch?v=abc" });
    expect(await sourceSteps.fetch(job({ step: "fetch", refId: s.id }))).toMatchObject({ next: "transcribe", state: { fileUri: "https://www.youtube.com/watch?v=abc" } });
  });
});

describe("summarise, cards, publish", () => {
  it("run end to end through the job runner", async () => {
    process.env.OBSIDIAN_REPO = "me/vault"; process.env.DISCORD_WEBHOOK_URL = "https://hook"; process.env.APP_URL = "https://app.test";
    await (await getDb()).delete(schema.knowledgeJobs); // leftovers from the tests above
    const text = "fact ".repeat(80).trim();
    const made = await createSource({ text, title: "Sleep" });
    const id = (made as { id: number }).id;
    generateJson
      .mockResolvedValueOnce({ title: "Sleep better", summary: "S.", keyPoints: ["a", "b", "c", "d", "e"] })
      .mockResolvedValueOnce({ cards: [{ front: "q1", back: "a1" }, { front: "q2", back: "a2" }] });
    for (let i = 0; i < 5; i++) await runOne(STEPS, new Date(Date.now() + 10 * 60_000 + i));
    const s = await getSource(id);
    expect(s).toMatchObject({ status: "ready", summary: "S.", title: "Sleep" });
    expect(s.keyPoints).toHaveLength(5);
    expect(s.obsidianPath).toMatch(new RegExp(`^90 Anvinia/Knowledge/\\d{4}-\\d{2}-\\d{2} Sleep \\(${id}\\)\\.md$`));
    expect(upsertFile).toHaveBeenCalledOnce();
    const cards = await (await getDb()).select().from(schema.flashcards).where(eq(schema.flashcards.sourceId, id));
    expect(cards).toHaveLength(2);
    const embed = (sendDiscord.mock.calls[0] as unknown as [{ embeds: { title: string; url: string; color: number }[] }])[0].embeds[0];
    expect(embed).toMatchObject({ title: "📚 Ready: Sleep", url: `https://app.test/knowledge/source/${id}`, color: 0x9e2b25 });
  }, 60_000);
  it("publish without OBSIDIAN_REPO still marks ready, with a note", async () => {
    const s = await newSource({ kind: "article", title: "T", summary: "x", keyPoints: ["1"], transcript: "t" });
    expect(await sourceSteps.publish(job({ step: "publish", refId: s.id }))).toMatchObject({ next: null });
    const row = await getSource(s.id);
    expect(row.status).toBe("ready");
    expect(row.error).toMatch(/OBSIDIAN_REPO/);
    expect(upsertFile).not.toHaveBeenCalled();
    expect(sendDiscord).not.toHaveBeenCalled();
  });
});

describe("onJobFailed", () => {
  it("marks the source failed and pings", async () => {
    process.env.DISCORD_WEBHOOK_URL = "https://hook";
    const s = await newSource({ title: "Podcast X" });
    await onJobFailed(job({ refId: s.id, status: "failed", error: "Gemini 500" }));
    expect(await getSource(s.id)).toMatchObject({ status: "failed", error: "Gemini 500" });
    expect((sendDiscord.mock.calls[0] as unknown as [{ embeds: { title: string; color: number }[] }])[0].embeds[0]).toMatchObject({ title: "📚 Couldn't process Podcast X", description: "Gemini 500", color: 0x9e2b25 });
  });
  it("clips a long title and error to Discord's limits", async () => {
    process.env.DISCORD_WEBHOOK_URL = "https://hook";
    const s = await newSource({ title: "T".repeat(400) });
    await onJobFailed(job({ refId: s.id, status: "failed", error: "E".repeat(3000) }));
    const embed = (sendDiscord.mock.calls[0] as unknown as [{ embeds: { title: string; description: string }[] }])[0].embeds[0];
    expect(embed.title).toBe(`📚 Couldn't process ${"T".repeat(200)}`);
    expect(embed.title.length).toBeLessThanOrEqual(256);
    expect(embed.description.length).toBeLessThanOrEqual(1500);
    expect(embed.description.startsWith("EEE")).toBe(true);
  });
  it("clips a long title in the ready ping", async () => {
    process.env.DISCORD_WEBHOOK_URL = "https://hook";
    const s = await newSource({ kind: "article", title: "R".repeat(400), summary: "x", keyPoints: ["1"], transcript: "t" });
    await sourceSteps.publish(job({ step: "publish", refId: s.id }));
    const embed = (sendDiscord.mock.calls[0] as unknown as [{ embeds: { title: string }[] }])[0].embeds[0];
    expect(embed.title).toBe(`📚 Ready: ${"R".repeat(200)}`);
  });
});

describe("render", () => {
  it("renderSourceMd layout", () => {
    const md = renderSourceMd({ url: "https://e.com/a", kind: "article", title: "T", summary: "Sum.", keyPoints: ["x", "y"], transcript: "Body", added: "2026-11-26" });
    expect(md).toBe('---\nsource: "https://e.com/a"\nkind: article\nadded: 2026-11-26\n---\n\n# T\n\n## Summary\n\nSum.\n\n## Key points\n\n1. x\n2. y\n\n## Transcript\n\nBody\n');
  });
  it("sourcePath strips unsafe characters", () => {
    expect(sourcePath('A/B\\C:D*E?F"G<H>I|J#K^L[M]N', "2026-11-26", 7)).toBe("90 Anvinia/Knowledge/2026-11-26 ABCDEFGHIJKLMN (7).md");
    expect(sourcePath("x".repeat(100), "2026-11-26", 42)).toBe(`90 Anvinia/Knowledge/2026-11-26 ${"x".repeat(80)} (42).md`);
  });
  it("sourcePath keeps two same-day sources with the same title apart", () => {
    expect(sourcePath("Same", "2026-11-26", 1)).not.toBe(sourcePath("Same", "2026-11-26", 2));
  });
});
