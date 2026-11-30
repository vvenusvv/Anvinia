import "server-only";
import { and, eq, isNull, ne } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { generateGrounded, generateJson } from "@/lib/integrations/gemini";
import { readFile, upsertFile } from "@/lib/integrations/github";
import { applySearchRules, applySourceRules, cardsFromCheck, type CheckResult } from "./check-logic";
import { insertCards } from "./cards";
import { enqueue, type Job, type StepFn } from "./jobs";
import { classifyUrl, noteSource, readFrontmatter, setCheckedProp } from "./parse";
import {
  CHECK_SOURCE_SYSTEM, CHECK_STRUCTURE_SYSTEM, CheckSourceOut, CheckStructureOut,
  checkSourcePrompt, checkSourceSchema, checkStructurePrompt, checkStructureSchema, linksFromIndexes,
} from "./prompts";
import { createSource } from "./source-steps";

const { noteChecks, knowledgeSources: sources, flashcards } = schema;

const GEMINI = { timeoutS: 240 };
const MAX_WAIT_MS = 2 * 3600_000;

/** What is stored in `note_checks.result`: the check plus two small notes for the screen. */
export type StoredCheck = CheckResult & { markSkipped?: boolean; sourceNote?: string; markError?: string; error?: string };

const GROUNDED_SYSTEM =
  "You fact-check a learner's notes using Google Search. Go through the notes claim by claim and say whether each is correct, wrong (and what is true instead), or can't be verified. Cite what you found.";

/** Queues a check of one vault note. */
export async function startCheck(path: string): Promise<{ id: number }> {
  const db = await getDb();
  const [row] = await db.insert(noteChecks).values({ path, sha: "" }).returning({ id: noteChecks.id });
  await enqueue("check", row.id, "read");
  return { id: row.id };
}

async function load(job: Job) {
  const db = await getDb();
  const [c] = await db.select().from(noteChecks).where(eq(noteChecks.id, job.refId));
  if (!c) throw new Error("Check was deleted");
  return c;
}

async function patch(id: number, fields: Partial<typeof noteChecks.$inferInsert>) {
  await (await getDb()).update(noteChecks).set(fields).where(eq(noteChecks.id, id));
}

const failedNote = (why: string) => `Couldn't fetch the source (${why}), so this was checked with a web search instead`;

const readStep: StepFn = async (job) => {
  const c = await load(job);
  await patch(c.id, { status: "working" });
  const { content, sha } = await readFile(c.path);
  await patch(c.id, { sha });
  const url = noteSource(content);
  const cls = url ? classifyUrl(url) : null;
  if (url && cls && !("error" in cls)) {
    const [existing] = await (await getDb()).select().from(sources).where(eq(sources.url, cls.normalised));
    if (existing?.status === "failed") {
      // Don't re-queue a failed source from a check.
      await patch(c.id, { sourceId: existing.id, mode: "search" });
      return { next: "verify", state: { content, sha, sourceNote: failedNote(existing.error ?? "unknown error") } };
    }
    const s = await createSource({ url });
    if (!("error" in s)) {
      await patch(c.id, { sourceId: s.id, mode: "source" });
      return { next: "waitSource", state: { content, sha } };
    }
  }
  await patch(c.id, { mode: "search" });
  return { next: "verify", state: { content, sha } };
};

const waitSourceStep: StepFn = async (job) => {
  const c = await load(job);
  const [s] = c.sourceId ? await (await getDb()).select().from(sources).where(eq(sources.id, c.sourceId)) : [];
  const fallback = async (why: string) => {
    await patch(c.id, { mode: "search" });
    return { next: "verify", state: { sourceNote: failedNote(why) } };
  };
  if (!s) return fallback("it was deleted");
  if (s.status === "ready") return { next: "verify" };
  if (s.status === "failed") return fallback(s.error ?? "unknown error");
  if (Date.now() - c.createdAt.getTime() > MAX_WAIT_MS) return fallback("it took too long");
  return { wait: true };
};

const verifyStep: StepFn = async (job) => {
  const c = await load(job);
  const content = String(job.state.content ?? "");
  const recall = readFrontmatter(content).body;
  let result: StoredCheck;
  let transcript = "";
  if (c.mode === "source" && c.sourceId) {
    const [s] = await (await getDb()).select().from(sources).where(eq(sources.id, c.sourceId));
    transcript = s?.transcript ?? "";
  }
  let sourceNote = typeof job.state.sourceNote === "string" ? job.state.sourceNote : undefined;
  if (c.mode === "source" && !transcript) sourceNote = "The source had no text, so this was checked with a web search instead";
  if (c.mode === "source" && transcript) {
    const out = CheckSourceOut.parse(await generateJson(CHECK_SOURCE_SYSTEM, checkSourcePrompt(transcript, recall), checkSourceSchema, GEMINI));
    result = applySourceRules(out, transcript);
  } else {
    const grounded = await generateGrounded(GROUNDED_SYSTEM, recall, GEMINI);
    const out = CheckStructureOut.parse(
      await generateJson(CHECK_STRUCTURE_SYSTEM, checkStructurePrompt(recall, grounded.text, grounded.urls), checkStructureSchema, GEMINI),
    );
    result = applySearchRules(linksFromIndexes(out, grounded.urls), new Set(grounded.urls.map((u) => u.url)));
    if (c.mode === "source") await patch(c.id, { mode: "search" }); // source had no text to check against
  }
  if (sourceNote) result.sourceNote = sourceNote;
  await patch(c.id, { result });
  return { next: "cards" };
};

const cardsStep: StepFn = async (job) => {
  const c = await load(job);
  const db = await getDb();
  // Replace the earlier check's cards that were never reviewed; reviewed ones keep their schedule.
  await db.delete(flashcards).where(and(eq(flashcards.notePath, c.path), isNull(flashcards.lastReviewedOn), ne(flashcards.checkId, c.id)));
  await db.delete(flashcards).where(eq(flashcards.checkId, c.id)); // a retried step must not double up
  const cards = cardsFromCheck((c.result ?? { claims: [], missed: [] }) as CheckResult);
  await insertCards(cards.map(({ front, back }) => ({ front, back, notePath: c.path, checkId: c.id })));
  return { next: "mark" };
};

const markStep: StepFn = async (job) => {
  const c = await load(job);
  const result = { ...((c.result ?? { claims: [], missed: [] }) as StoredCheck) };
  if (!process.env.OBSIDIAN_REPO) {
    result.markSkipped = true;
  } else {
    const today = todayIn((await getSettings()).timezone);
    const updated = setCheckedProp(String(job.state.content ?? ""), today);
    try {
      const r = await upsertFile(c.path, updated, "Anvinia: checked note", String(job.state.sha ?? c.sha));
      if (r === "conflict") result.markSkipped = true;
    } catch (e) {
      // The check itself is finished; a failed property write must not throw it away.
      result.markSkipped = true;
      result.markError = e instanceof Error ? e.message : String(e);
    }
  }
  await patch(c.id, { result, status: "done", checkedAt: new Date() });
  return { next: null };
};

/** Called when the runner gives up on a check job. No Discord ping: the owner is watching the screen. */
export async function failCheck(job: Job): Promise<void> {
  const [row] = await (await getDb()).select().from(noteChecks).where(eq(noteChecks.id, job.refId));
  if (!row) return;
  await patch(row.id, { status: "failed", result: { ...((row.result as object | null) ?? { claims: [], missed: [] }), error: job.error ?? "Unknown error" } });
}

export const checkSteps = {
  read: readStep, waitSource: waitSourceStep, verify: verifyStep, cards: cardsStep, mark: markStep,
} satisfies Record<string, StepFn>;
