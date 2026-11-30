import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { PRESS_RED } from "@/lib/brand";
import { generateJson, type Part } from "@/lib/integrations/gemini";
import { fileState, uploadFromUrl } from "@/lib/integrations/gemini-files";
import { appleIds, classifyUrl, htmlToText } from "./parse";
import { appleSlug, lookupEpisode } from "@/lib/integrations/apple-podcasts";
import { youtubeTitle } from "@/lib/integrations/youtube";
import { sendDiscord } from "@/lib/integrations/discord";
import { upsertFile } from "@/lib/integrations/github";
import { insertCards } from "./cards";
import { enqueue, type Job, type StepFn } from "./jobs";
import { CARDS_SYSTEM, CardsOut, SUMMARISE_SYSTEM, SummariseOut, TRANSCRIBE_SYSTEM, TranscribeOut, cardsSchema, summariseSchema, transcribePrompt, transcribeSchema, youtubeClipPrompt } from "./prompts";
import { renderSourceMd, sourcePath } from "./render";

const { knowledgeSources: sources, flashcards } = schema;

export const WINDOW_S = 1200;
const MAX_AUDIO_S = 14400;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MIN_TEXT = 200;
const MIN_ARTICLE = 500;
const UPLOAD_MAX_AGE_MS = 47 * 3600_000;
const POLL_EVERY_MS = 5_000, POLL_FOR_MS = 60_000, PROCESSING_MAX_MS = 30 * 60_000;
const GEMINI = { timeoutS: 240 };
const YOUTUBE = /^https?:\/\/([a-z0-9-]+\.)?(youtube\.com|youtu\.be)\//i;
const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

type Created = { id: number; title: string; status: string } | { error: string };
export type SourceInput =
  | { url: string }
  | { text: string; title?: string }
  | { file: { name: string; type: string; bytes: Uint8Array } };

const lower = (s: string) => s.toLowerCase();
const stem = (name: string) => name.replace(/\.[^.]+$/, "");

async function insertSource(values: typeof sources.$inferInsert) {
  const db = await getDb();
  const [row] = await db.insert(sources).values(values).returning();
  return row;
}

/** Adds a source and queues its pipeline. A known URL returns the existing row (a failed one is re-queued). */
export async function createSource(input: SourceInput): Promise<Created> {
  if ("url" in input) {
    const c = classifyUrl(input.url);
    if ("error" in c) return c;
    const db = await getDb();
    const [existing] = await db.select().from(sources).where(eq(sources.url, c.normalised));
    if (existing) {
      if (existing.status === "failed") {
        await db.update(sources).set({ status: "queued", error: null, updatedAt: new Date() }).where(eq(sources.id, existing.id));
        await enqueue("source", existing.id, "fetch");
        return { id: existing.id, title: existing.title || c.normalised, status: "queued" };
      }
      return { id: existing.id, title: existing.title || c.normalised, status: existing.status };
    }
    const row = await insertSource({ kind: c.kind, url: c.normalised });
    await enqueue("source", row.id, "fetch");
    return { id: row.id, title: c.normalised, status: row.status };
  }

  if ("text" in input) {
    const text = input.text.trim();
    if (text.length < MIN_TEXT) return { error: "Too short to summarise" };
    const row = await insertSource({ kind: "text", title: input.title?.trim() ?? "", transcript: text });
    await enqueue("source", row.id, "fetch");
    return { id: row.id, title: row.title || "Pasted text", status: row.status };
  }

  const { name, type, bytes } = input.file;
  if (bytes.length > MAX_FILE_BYTES) return { error: "File is over 4 MB — paste the text instead" };
  const n = lower(name);
  const isPdf = type === "application/pdf" || n.endsWith(".pdf");
  const isText = type === "text/plain" || type === "text/markdown" || n.endsWith(".txt") || n.endsWith(".md");
  if (!isPdf && !isText) return { error: "Upload a PDF, .txt or .md file" };
  if (isPdf) {
    const row = await insertSource({ kind: "file", title: stem(name) });
    await enqueue("source", row.id, "fetch", { pdfB64: Buffer.from(bytes).toString("base64") });
    return { id: row.id, title: row.title, status: row.status };
  }
  const text = new TextDecoder().decode(bytes).trim();
  if (text.length < MIN_TEXT) return { error: "Too short to summarise" };
  const row = await insertSource({ kind: "file", title: stem(name), transcript: text });
  await enqueue("source", row.id, "fetch");
  return { id: row.id, title: row.title, status: row.status };
}

async function load(job: Job) {
  const db = await getDb();
  const [s] = await db.select().from(sources).where(eq(sources.id, job.refId));
  if (!s) throw new Error("Source was deleted");
  return s;
}

async function patch(id: number, fields: Partial<typeof sources.$inferInsert>) {
  const db = await getDb();
  await db.update(sources).set({ ...fields, updatedAt: new Date() }).where(eq(sources.id, id));
}

function audioMime(url: string): string {
  const p = (() => { try { return new URL(url).pathname.toLowerCase(); } catch { return ""; } })();
  if (p.endsWith(".m4a") || p.endsWith(".mp4")) return "audio/mp4";
  if (p.endsWith(".wav")) return "audio/wav";
  return "audio/mpeg";
}

const fetchStep: StepFn = async (job) => {
  const s = await load(job);
  await patch(s.id, { status: "working", error: null });

  if (s.transcript) return { next: "summarise" }; // pasted text or a .txt/.md file
  if (job.state.pdfB64) return { next: "transcribe" };
  if (!s.url) throw new Error("Source has no link");

  if (s.kind === "youtube") {
    const title = await youtubeTitle(s.url);
    await patch(s.id, { title });
    return { next: "transcribe", state: { fileUri: s.url, mimeType: "video/mp4" } }; // Gemini reads YouTube links directly
  }
  if (s.kind === "podcast") {
    const ids = appleIds(s.url);
    if ("error" in ids) throw new Error(ids.error);
    const ep = await lookupEpisode(ids.showId, ids.episodeId, { slug: appleSlug(s.url) ?? undefined });
    await patch(s.id, { title: ep.title, durationS: ep.durationS });
    return { next: "upload", state: { audioUrl: ep.audioUrl, durationS: ep.durationS, mimeType: audioMime(ep.audioUrl) } };
  }
  if (s.kind === "audio") {
    const last = decodeURIComponent(new URL(s.url).pathname.split("/").filter(Boolean).pop() ?? "");
    await patch(s.id, { title: s.title || stem(last) || s.url });
    return { next: "upload", state: { audioUrl: s.url, durationS: null, mimeType: audioMime(s.url) } };
  }

  const res = await fetch(s.url, {
    headers: { "User-Agent": BROWSER_UA, Accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Couldn't fetch the page (${res.status})`);
  const { title, text } = htmlToText(await res.text());
  if (text.length < MIN_ARTICLE) throw new Error("Couldn't read this page — paste the text instead");
  await patch(s.id, { title: title || s.title || s.url, transcript: text });
  return { next: "summarise" };
};

const uploadStep: StepFn = async (job) => {
  const st = job.state as { audioUrl?: string; mimeType?: string; fileUri?: string; fileName?: string; uploadedAt?: string };
  const fresh = st.fileUri && st.fileName && st.uploadedAt && Date.now() - new Date(st.uploadedAt).getTime() < UPLOAD_MAX_AGE_MS;
  if (!fresh) {
    if (!st.audioUrl) throw new Error("No audio link to upload");
    const up = await uploadFromUrl(st.audioUrl, st.mimeType ?? "audio/mpeg");
    // Return here so the processing check runs with a fresh time budget.
    return { next: "upload", state: { fileUri: up.uri, fileName: up.name, uploadedAt: new Date().toISOString() } };
  }
  // Gemini usually finishes within a minute: poll here rather than costing a 30 s wait and a fresh run each time.
  const polledFrom = Date.now();
  for (;;) {
    const state = await fileState(st.fileName!);
    if (state === "FAILED") throw new Error("Gemini couldn't process the audio file");
    if (state !== "PROCESSING") return { next: "transcribe" };
    if (Date.now() - new Date(st.uploadedAt!).getTime() >= PROCESSING_MAX_MS) throw new Error("Gemini couldn't process the audio");
    if (Date.now() - polledFrom >= POLL_FOR_MS) return { wait: true };
    await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
  }
};

type Piece = { start: number; text: string };
const joinPieces = (pieces: Piece[]) => [...pieces].sort((a, b) => a.start - b.start).map((p) => p.text.trim()).filter(Boolean).join("\n\n");

const transcribeStep: StepFn = async (job) => {
  const st = job.state as {
    pdfB64?: string | null; fileUri?: string; mimeType?: string; audioUrl?: string; uploadedAt?: string;
    durationS?: number | null; nextStart?: number; pieces?: Piece[];
  };

  if (st.pdfB64) {
    const out = TranscribeOut.parse(await generateJson(
      "You extract text from documents. Output the full text verbatim with no commentary. Set reachedEnd to true.",
      [{ inlineData: { mimeType: "application/pdf", data: st.pdfB64 } }, { text: "Extract the full text of this document." }],
      transcribeSchema, GEMINI,
    ));
    if (!out.text.trim()) throw new Error("Couldn't read any text in this PDF");
    await patch(job.refId, { transcript: out.text.trim() });
    return { next: "summarise", state: { pdfB64: null } };
  }

  if (st.audioUrl && st.uploadedAt && Date.now() - new Date(st.uploadedAt).getTime() >= UPLOAD_MAX_AGE_MS) {
    return { next: "upload", state: { fileUri: null, fileName: null, uploadedAt: null } }; // Gemini deletes files after 48 h
  }
  if (!st.fileUri) throw new Error("No audio to transcribe");

  const start = st.nextStart ?? 0;
  const pieces = [...(st.pieces ?? [])];
  // A YouTube link is read whole unless clipped: send only this window, at low resolution (speech is all we need).
  const youtube = YOUTUBE.test(st.fileUri);
  const media: Part = youtube
    ? { fileData: { fileUri: st.fileUri, mimeType: st.mimeType }, videoMetadata: { startOffset: `${start}s`, endOffset: `${start + WINDOW_S}s` } }
    : { fileData: { fileUri: st.fileUri, mimeType: st.mimeType } };
  const out = TranscribeOut.parse(await generateJson(
    TRANSCRIBE_SYSTEM,
    [media, { text: (youtube ? youtubeClipPrompt : transcribePrompt)(start, start + WINDOW_S) }],
    transcribeSchema, youtube ? { ...GEMINI, generationConfig: { mediaResolution: "MEDIA_RESOLUTION_LOW" } } : GEMINI,
  ));
  const empty = !out.text.trim();
  if (!empty && !pieces.some((p) => p.start === start)) pieces.push({ start, text: out.text });
  const nextStart = start + WINDOW_S;
  // An empty later window means the audio ended (YouTube has no known duration, and every window re-reads the audio).
  // A YouTube clip always "ends" at its own end, so its reachedEnd means nothing: only an empty later window stops it.
  const done = (!youtube && out.reachedEnd) || (empty && start > 0) || (st.durationS != null && nextStart >= st.durationS) || nextStart >= MAX_AUDIO_S;
  if (!done) return { next: "transcribe", state: { pieces, nextStart } };
  const transcript = joinPieces(pieces);
  if (!transcript) throw new Error("Transcription returned no text");
  await patch(job.refId, { transcript });
  return { next: "summarise", state: { pieces: null } };
};

const summariseStep: StepFn = async (job) => {
  const s = await load(job);
  if (!s.transcript) throw new Error("Nothing to summarise");
  const out = SummariseOut.parse(await generateJson(
    SUMMARISE_SYSTEM,
    `${s.title ? `Known title: ${s.title}\n\n` : ""}SOURCE:\n${s.transcript}`,
    summariseSchema, GEMINI,
  ));
  await patch(s.id, { title: s.title || out.title, summary: out.summary, keyPoints: out.keyPoints });
  return { next: "cards" };
};

const cardsStep: StepFn = async (job) => {
  const s = await load(job);
  const db = await getDb();
  const have = await db.select({ id: flashcards.id }).from(flashcards).where(eq(flashcards.sourceId, s.id)).limit(1);
  if (have.length) return { next: "publish" }; // a retry after the cards were saved
  const out = CardsOut.parse(await generateJson(
    CARDS_SYSTEM,
    `TITLE: ${s.title}\n\nKEY POINTS:\n${(s.keyPoints ?? []).map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\nSUMMARY:\n${s.summary ?? ""}`,
    cardsSchema, GEMINI,
  ));
  await insertCards(out.cards.filter((c) => c.front.trim() && c.back.trim()).map((c) => ({ front: c.front.trim(), back: c.back.trim(), sourceId: s.id })));
  return { next: "publish" };
};

const sourceLink = (id: number) => { const base = appUrl(); return base ? `${base}/knowledge/source/${id}` : undefined; };

/** Cuts to `n` characters (whole code points, so an emoji is never split). */
const clip = (s: string, n: number) => Array.from(s).slice(0, n).join("");

// Discord rejects an embed title over 256 characters (and a description over 4096).
async function ping(title: string, url?: string, description?: string) {
  if (!process.env.DISCORD_WEBHOOK_URL) return;
  const embed = { title, ...(description ? { description: clip(description, 1500) } : {}), ...(url ? { url } : {}), color: PRESS_RED };
  try { await sendDiscord({ embeds: [embed] }); } catch { /* a missed ping must not fail the source */ }
}

const publishStep: StepFn = async (job) => {
  const s = await load(job);
  const tz = (await getSettings()).timezone;
  const added = todayIn(tz, s.createdAt);
  let obsidianPath: string | null = s.obsidianPath;
  let error: string | null = null;
  if (process.env.OBSIDIAN_REPO) {
    obsidianPath = sourcePath(s.title, added, s.id);
    await upsertFile(obsidianPath, renderSourceMd({ ...s, added }), `Add source: ${s.title}`);
  } else {
    error = "Not saved to the vault: OBSIDIAN_REPO is not set";
  }
  await patch(s.id, { status: "ready", error, obsidianPath });
  await ping(`📚 Ready: ${clip(s.title, 200)}`, sourceLink(s.id));
  return { next: null };
};

/** Called when the runner gives up on a source job: record the failure and tell the owner. */
export async function failSource(job: Job): Promise<void> {
  const error = job.error ?? "Unknown error";
  const [s] = await (await getDb()).select().from(sources).where(eq(sources.id, job.refId));
  if (!s) return;
  await patch(s.id, { status: "failed", error });
  await ping(`📚 Couldn't process ${clip(s.title || s.url || "a source", 200)}`, sourceLink(s.id), error);
}

export const sourceSteps = {
  fetch: fetchStep,
  upload: uploadStep,
  transcribe: transcribeStep,
  summarise: summariseStep,
  cards: cardsStep,
  publish: publishStep,
} satisfies Record<string, StepFn>;
