import { z } from "zod";
import type { CheckResult } from "./check-logic";

const Card = z.object({ front: z.string(), back: z.string() });
const cardSchema = {
  type: "OBJECT",
  properties: { front: { type: "STRING", description: "question or cue" }, back: { type: "STRING", description: "short answer" } },
  required: ["front", "back"],
};
const VERDICTS = ["correct", "wrong", "unsupported", "unverified"] as const;

// --- Transcription -------------------------------------------------------
export const TRANSCRIBE_SYSTEM =
  "You transcribe audio. Output the speech verbatim, word for word, with no summary, commentary or timestamps. " +
  "Set reachedEnd to true only if your text reaches the end of the audio.";
const clock = (sec: number) => {
  const t = Math.floor(sec), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = t % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
};
export const transcribePrompt = (fromSeconds: number, toSeconds: number) =>
  `Transcribe verbatim from ${clock(fromSeconds)} to ${clock(toSeconds)}. Reply { text, reachedEnd }. ` +
  "Include only speech inside that range; set reachedEnd to true if the audio ends before it does.";
/** For a clipped YouTube window: the model sees only the clip, so it can't tell where the video ends (reachedEnd is ignored). */
export const youtubeClipPrompt = (fromSeconds: number, toSeconds: number) =>
  `This clip is ${clock(fromSeconds)} to ${clock(toSeconds)} of a longer video. Transcribe all speech in it verbatim. Reply { text, reachedEnd }.`;
export const TranscribeOut = z.object({ text: z.string(), reachedEnd: z.boolean() });
export const transcribeSchema = {
  type: "OBJECT",
  properties: {
    text: { type: "STRING", description: "verbatim transcript" },
    reachedEnd: { type: "BOOLEAN", description: "true if the transcript reaches the end of the audio" },
  },
  required: ["text", "reachedEnd"],
};

// --- Summary -------------------------------------------------------------
export const SUMMARISE_SYSTEM =
  "You summarise a source for a learner. Be factual and use only what the source says. keyPoints are 5 to 12 short, self-contained points.";
export const SummariseOut = z.object({ title: z.string(), summary: z.string(), keyPoints: z.array(z.string()).min(5).max(12) });
export const summariseSchema = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    summary: { type: "STRING", description: "one short paragraph" },
    keyPoints: { type: "ARRAY", items: { type: "STRING" }, description: "5 to 12 key points" },
  },
  required: ["title", "summary", "keyPoints"],
};

// --- Flashcards ----------------------------------------------------------
export const CARDS_SYSTEM =
  "You write flashcards from a source. One fact per card; the front is a question or cue, the back a short answer. Use only what the source says.";
export const CardsOut = z.object({ cards: z.array(Card) });
export const cardsSchema = {
  type: "OBJECT",
  properties: { cards: { type: "ARRAY", items: cardSchema } },
  required: ["cards"],
};

// --- Check against the source -------------------------------------------
export const CHECK_SOURCE_SYSTEM =
  "You check a learner's written recall against a source transcript. Split the recall into claims. For each claim give a verdict: " +
  "correct (the source supports it), wrong (the source contradicts it), or unsupported (the source doesn't cover it). " +
  "For correct and wrong claims, quote the supporting or contradicting passage verbatim from the source in quote. " +
  "Add a flashcard (card) for every claim judged correct or wrong (for a wrong claim the card teaches the right fact), " +
  "and list important points from the source the learner missed in missed, each with a card.";
export const checkSourcePrompt = (source: string, recall: string) => `SOURCE:\n${source}\n\nLEARNER'S RECALL:\n${recall}`;

const ClaimOut = z.object({
  text: z.string(),
  verdict: z.enum(VERDICTS),
  explanation: z.string(),
  quote: z.string().optional(),
  card: Card.optional(),
});
const MissedOut = z.object({ point: z.string(), card: Card.optional() });
export const CheckSourceOut = z.object({ claims: z.array(ClaimOut), missed: z.array(MissedOut) });
const claimProps = {
  text: { type: "STRING", description: "the learner's claim" },
  verdict: { type: "STRING", enum: [...VERDICTS] },
  explanation: { type: "STRING", description: "one or two sentences" },
};
export const checkSourceSchema = {
  type: "OBJECT",
  properties: {
    claims: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { ...claimProps, quote: { type: "STRING", description: "verbatim passage from the source" }, card: cardSchema },
        required: ["text", "verdict", "explanation"],
      },
    },
    missed: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { point: { type: "STRING" }, card: cardSchema }, required: ["point"] },
    },
  },
  required: ["claims", "missed"],
};

// --- Check against the web: structure grounded text ----------------------
export const CHECK_STRUCTURE_SYSTEM =
  "You turn a web-grounded fact-check into structured claims. Use only the grounded text and the numbered URLs. " +
  "Verdicts: correct, wrong, or unverified. For each claim list the numbers of the URLs that support the verdict in links. " +
  "Add a flashcard (card) for every claim judged correct or wrong (for a wrong claim the card teaches the right fact).";
export const checkStructurePrompt = (recall: string, grounded: string, urls: { title: string; url: string }[]) =>
  `LEARNER'S RECALL:\n${recall}\n\nGROUNDED FACT-CHECK:\n${grounded}\n\nURLS:\n${urls.map((u, i) => `[${i}] ${u.title} ${u.url}`).join("\n")}`;

const StructClaim = ClaimOut.omit({ quote: true }).extend({ links: z.array(z.number().int()).default([]) });
export const CheckStructureOut = z.object({ claims: z.array(StructClaim), missed: z.array(MissedOut).default([]) });
export const checkStructureSchema = {
  type: "OBJECT",
  properties: {
    claims: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { ...claimProps, links: { type: "ARRAY", items: { type: "INTEGER" }, description: "indexes into the URL list" }, card: cardSchema },
        required: ["text", "verdict", "explanation", "links"],
      },
    },
    missed: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { point: { type: "STRING" }, card: cardSchema }, required: ["point"] },
    },
  },
  required: ["claims", "missed"],
};

/** Maps CHECK_STRUCTURE's link indexes back to {title,url}; out-of-range indexes are dropped. */
export function linksFromIndexes(
  r: { claims: (Omit<CheckResult["claims"][number], "links"> & { links?: number[] })[]; missed: CheckResult["missed"] },
  urls: { title: string; url: string }[],
): CheckResult {
  return {
    claims: r.claims.map(({ links, ...c }) => ({
      ...c,
      links: (links ?? []).filter((i) => Number.isInteger(i) && urls[i]).map((i) => ({ title: urls[i].title, url: urls[i].url })),
    })),
    missed: r.missed,
  };
}
