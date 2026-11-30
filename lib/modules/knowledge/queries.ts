import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { listMarkdown } from "@/lib/integrations/github";
import { countDue, dueCards, type Card } from "./cards";
import type { StoredCheck } from "./check-steps";
import type { Verdict } from "./check-logic";
import { enqueue, kickWorker, type Job } from "./jobs";

const { knowledgeSources: sources, knowledgeJobs: jobs, noteChecks, flashcards } = schema;

export type Source = typeof sources.$inferSelect;
export type NoteCheck = typeof noteChecks.$inferSelect;
export type Counts = Record<Verdict | "missed", number>;

/** A source as the list shows it. */
export type SourceRow = {
  id: number; kind: string; url: string | null; title: string; status: string; error: string | null;
  keyPoints: number; createdAt: Date;
  /** "transcribing 20/58 min" while working, null otherwise. */
  progress: string | null;
  /** A failed PDF whose bytes were not kept: Retry can't help, the file must be uploaded again. */
  needsUpload: boolean;
};

export type NoteRow = {
  path: string; title: string; folder: string;
  lastCheck: { checkedAt: Date; counts: Counts } | null;
  checking: boolean;
  failed: string | null;
};

export const knowledgeFolder = () => process.env.OBSIDIAN_KNOWLEDGE_FOLDER || "30 Knowledge";

/** What isn't set up, in the owner's words. */
export function notConnected(): string[] {
  const out: string[] = [];
  if (!process.env.GEMINI_API_KEY) out.push("Gemini");
  if (!process.env.OBSIDIAN_REPO || !process.env.GITHUB_TOKEN) out.push("Obsidian vault");
  return out;
}

/** "30 Knowledge/Sleep/Basics.md" → "Basics". */
export const noteTitle = (path: string) => (path.split("/").pop() ?? path).replace(/\.md$/i, "");

/** Subfolder inside the knowledge folder, "" at the top level. */
export function noteFolder(path: string, root = knowledgeFolder()): string {
  const prefix = root.replace(/\/+$/, "") + "/";
  const rel = path.startsWith(prefix) ? path.slice(prefix.length) : path;
  return rel.split("/").slice(0, -1).join("/");
}

/** A link without a title yet reads as "example.com · why-we-forget". */
function linkLabel(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split("/").filter(Boolean).pop();
    return u.hostname.replace(/^www\./, "") + (last ? ` · ${decodeURIComponent(last)}` : "");
  } catch {
    return url;
  }
}

export const sourceTitle = (s: { title: string; url: string | null; kind: string }) =>
  s.title || (s.url ? linkLabel(s.url) : s.kind === "text" ? "Pasted text" : "Untitled");

/** "GitHub 401: {json}" → "GitHub 401: Bad credentials". */
export function plainError(message: string): string {
  const m = /^(GitHub \d+): (.*)$/s.exec(message);
  if (!m) return message;
  try {
    const j = JSON.parse(m[2]) as { message?: unknown };
    if (typeof j.message === "string") return `${m[1]}: ${j.message}`;
  } catch { /* not JSON */ }
  return message.length > 200 ? `${message.slice(0, 200)}…` : message;
}

const mins = (s: number) => Math.round(s / 60);

/** Plain progress for a source that is queued or working, from its open job. */
export function progressText(job: Pick<Job, "step" | "state" | "status"> | null | undefined, durationS?: number | null): string {
  if (!job || job.status === "queued") return "waiting";
  const st = job.state as { nextStart?: number; durationS?: number | null; pdfB64?: string | null; fileUri?: string | null; uploadedAt?: string | null };
  switch (job.step) {
    case "fetch": return "fetching";
    case "upload": return st.fileUri && st.uploadedAt ? "processing audio" : "uploading audio";
    case "transcribe": {
      if (st.pdfB64) return "reading the PDF";
      const done = st.nextStart ?? 0;
      const total = st.durationS ?? durationS ?? null;
      if (total) return `transcribing ${mins(Math.min(done, total))}/${mins(total)} min`;
      return done ? `transcribing, ${mins(done)} min done` : "transcribing";
    }
    case "summarise": return "summarising";
    case "cards": return "making cards";
    case "publish": return "saving to the vault";
    default: return "waiting";
  }
}

export function countVerdicts(r: StoredCheck | null | undefined): Counts {
  const c: Counts = { correct: 0, wrong: 0, unsupported: 0, unverified: 0, missed: 0 };
  for (const cl of r?.claims ?? []) if (cl.verdict in c) c[cl.verdict] += 1;
  c.missed = r?.missed?.length ?? 0;
  return c;
}

const isOpen = (status: string) => status === "queued" || status === "working";

/** Open (queued or working) jobs of one kind, by the row they work on. */
async function openJobs(kind: "source" | "check"): Promise<Map<number, Job>> {
  const db = await getDb();
  const rows = await db.select().from(jobs)
    .where(and(eq(jobs.kind, kind), inArray(jobs.status, ["queued", "working"])))
    .orderBy(desc(jobs.id));
  const out = new Map<number, Job>();
  for (const j of rows) if (!out.has(j.refId)) out.set(j.refId, j);
  return out;
}

/** The newest failed job of a source. */
async function lastFailedJob(sourceId: number): Promise<Job | undefined> {
  const db = await getDb();
  const [j] = await db.select().from(jobs)
    .where(and(eq(jobs.kind, "source"), eq(jobs.refId, sourceId), eq(jobs.status, "failed")))
    .orderBy(desc(jobs.id)).limit(1);
  return j;
}

const needsUpload = (s: Source, failed: Job | undefined) =>
  s.status === "failed" && s.kind === "file" && !s.transcript && !failed?.state.pdfB64;

function toRow(s: Source, open: Job | undefined, failed: Job | undefined): SourceRow {
  return {
    id: s.id, kind: s.kind, url: s.url, title: sourceTitle(s), status: s.status, error: s.error,
    keyPoints: s.keyPoints?.length ?? 0, createdAt: s.createdAt,
    progress: isOpen(s.status) ? progressText(open, s.durationS) : null,
    needsUpload: needsUpload(s, failed),
  };
}

async function listNotes(): Promise<{ notes: NoteRow[]; notesError: string | null }> {
  let files: { path: string }[];
  try {
    files = await listMarkdown(knowledgeFolder());
  } catch (e) {
    return { notes: [], notesError: plainError(e instanceof Error ? e.message : String(e)) };
  }
  const db = await getDb();
  const paths = files.map((f) => f.path);
  const checks = paths.length
    ? await db.select().from(noteChecks).where(inArray(noteChecks.path, paths)).orderBy(desc(noteChecks.id))
    : [];
  const latest = new Map<string, NoteCheck>();
  const lastDone = new Map<string, NoteCheck>();
  for (const c of checks) {
    if (!latest.has(c.path)) latest.set(c.path, c);
    if (c.status === "done" && c.checkedAt && !lastDone.has(c.path)) lastDone.set(c.path, c);
  }
  const notes = files.map((f): NoteRow => {
    const l = latest.get(f.path);
    const d = lastDone.get(f.path);
    return {
      path: f.path, title: noteTitle(f.path), folder: noteFolder(f.path),
      lastCheck: d ? { checkedAt: d.checkedAt!, counts: countVerdicts(d.result as StoredCheck) } : null,
      checking: !!l && isOpen(l.status),
      failed: l?.status === "failed" ? ((l.result as StoredCheck | null)?.error ?? "Unknown error") : null,
    };
  });
  notes.sort((a, b) => a.path.localeCompare(b.path));
  return { notes, notesError: null };
}

export async function getKnowledgePage(opts: { notes?: boolean } = {}) {
  const db = await getDb();
  const today = todayIn((await getSettings()).timezone);
  const [due, rows, open] = await Promise.all([
    countDue(today),
    db.select().from(sources).orderBy(desc(sources.createdAt), desc(sources.id)),
    openJobs("source"),
  ]);
  const failedIds = rows.filter((s) => s.status === "failed" && s.kind === "file" && !s.transcript).map((s) => s.id);
  const failed = new Map<number, Job>();
  for (const id of failedIds) {
    const j = await lastFailedJob(id);
    if (j) failed.set(id, j);
  }
  const list = rows.map((s) => toRow(s, open.get(s.id), failed.get(s.id)));
  // The vault is only read on the Notes tab: it is a GitHub call.
  const { notes, notesError } = opts.notes === false ? { notes: [], notesError: null } : await listNotes();
  return { due, sources: list, notes, notesError, notConnected: notConnected() };
}

export async function getSourcePage(id: number) {
  const db = await getDb();
  const [s] = await db.select().from(sources).where(eq(sources.id, id));
  if (!s) return null;
  const [open, failed, cards] = await Promise.all([
    openJobs("source").then((m) => m.get(id)),
    s.status === "failed" ? lastFailedJob(id) : Promise.resolve(undefined),
    db.select().from(flashcards).where(eq(flashcards.sourceId, id)).orderBy(asc(flashcards.id)),
  ]);
  return { source: s, row: toRow(s, open, failed), cards };
}

export async function getNotePage(path: string) {
  const db = await getDb();
  const [check] = await db.select().from(noteChecks).where(eq(noteChecks.path, path)).orderBy(desc(noteChecks.id)).limit(1);
  const cards = check
    ? await db.select().from(flashcards).where(eq(flashcards.checkId, check.id)).orderBy(asc(flashcards.id))
    : [];
  const [source] = check?.sourceId ? await db.select().from(sources).where(eq(sources.id, check.sourceId)) : [];
  return {
    title: noteTitle(path), check: check ?? null, result: (check?.result ?? null) as StoredCheck | null,
    cards, source: source ?? null, notConnected: notConnected(),
  };
}

export type ReviewItem = Pick<Card, "id" | "front" | "back"> & { from: string | null };

/** Cards due today with where each came from. */
export async function getReviewCards(): Promise<ReviewItem[]> {
  const today = todayIn((await getSettings()).timezone);
  const due = await dueCards(today);
  const ids = [...new Set(due.map((c) => c.sourceId).filter((x): x is number => x != null))];
  const db = await getDb();
  const titles = new Map(
    ids.length ? (await db.select().from(sources).where(inArray(sources.id, ids))).map((s) => [s.id, sourceTitle(s)]) : [],
  );
  return due.map((c) => ({
    id: c.id, front: c.front, back: c.back,
    from: c.sourceId != null ? titles.get(c.sourceId) ?? null : c.notePath ? noteTitle(c.notePath) : null,
  }));
}

/** Re-queues a failed source from the step that failed. */
export async function requeueSource(id: number): Promise<{ error?: string }> {
  const db = await getDb();
  const [s] = await db.select().from(sources).where(eq(sources.id, id));
  if (!s) return { error: "Source not found" };
  if (s.status !== "failed") return {};
  const failed = await lastFailedJob(id);
  if (needsUpload(s, failed)) return { error: "Upload the file again" };
  await db.update(sources).set({ status: "queued", error: null, updatedAt: new Date() }).where(eq(sources.id, id));
  if (!failed) {
    await enqueue("source", id, "fetch");
    return {};
  }
  await db.update(jobs)
    .set({ status: "queued", attempts: 0, lockedUntil: null, error: null, updatedAt: new Date() })
    .where(eq(jobs.id, failed.id));
  kickWorker();
  return {};
}

/** Deletes a source, its cards (by cascade) and its jobs. */
export async function removeSource(id: number): Promise<void> {
  const db = await getDb();
  await db.delete(jobs).where(and(eq(jobs.kind, "source"), eq(jobs.refId, id)));
  await db.delete(sources).where(eq(sources.id, id));
}

/** True while the latest check of this note is still running. */
export async function checkRunning(path: string): Promise<boolean> {
  const db = await getDb();
  const [c] = await db.select({ status: noteChecks.status }).from(noteChecks).where(eq(noteChecks.path, path)).orderBy(desc(noteChecks.id)).limit(1);
  return !!c && isOpen(c.status);
}
