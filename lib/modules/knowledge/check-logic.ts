export type Verdict = "correct" | "wrong" | "unsupported" | "unverified";
export type KnowledgeCard = { front: string; back: string };
export type Claim = {
  text: string;
  verdict: Verdict;
  explanation: string;
  quote?: string;
  links?: { title: string; url: string }[];
  card?: KnowledgeCard;
};
export type MissedPoint = { point: string; card?: KnowledgeCard };
export type CheckResult = { claims: Claim[]; missed: MissedPoint[] };

export function normaliseForMatch(s: string): string {
  return s
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const MIN_QUOTE_WORDS = 4, MIN_QUOTE_CHARS = 20;

/** True when the quote is long enough to mean something (4+ words, 20+ characters) and appears in the source. */
export function quoteInSource(quote: string, source: string): boolean {
  const q = normaliseForMatch(quote);
  if (q.length < MIN_QUOTE_CHARS || q.split(" ").length < MIN_QUOTE_WORDS) return false;
  return normaliseForMatch(source).includes(q);
}

const isVerdictClaim = (c: Claim) => c.verdict === "correct" || c.verdict === "wrong";

export function applySourceRules(r: CheckResult, transcript: string): CheckResult {
  const claims = r.claims.map((c): Claim => {
    if (!isVerdictClaim(c)) return { ...c };
    if (c.quote && quoteInSource(c.quote, transcript)) return { ...c };
    const { quote: _quote, ...rest } = c;
    return { ...rest, verdict: "unsupported" };
  });
  return { claims, missed: [...r.missed] };
}

export function applySearchRules(r: CheckResult, groundedUrls: Set<string>): CheckResult {
  const claims = r.claims.map((c): Claim => {
    const links = (c.links ?? []).filter((l) => groundedUrls.has(l.url));
    // Search mode has no source, so "unsupported" (no matching quote) means the same as unverified here.
    const verdict: Verdict = c.verdict === "unsupported" || (isVerdictClaim(c) && links.length === 0) ? "unverified" : c.verdict;
    return { ...c, links, verdict };
  });
  return { claims, missed: [] };
}

export function cardsFromCheck(
  r: CheckResult,
  maxCorrect = 8,
): { front: string; back: string; priority: 0 | 1 }[] {
  const urgent: KnowledgeCard[] = [];
  for (const c of r.claims) if (c.verdict === "wrong" && c.card) urgent.push(c.card);
  for (const m of r.missed) if (m.card) urgent.push(m.card);
  const correct: KnowledgeCard[] = [];
  for (const c of r.claims) if (c.verdict === "correct" && c.card) correct.push(c.card);
  return [
    ...urgent.map((c) => ({ front: c.front, back: c.back, priority: 0 as const })),
    ...correct.slice(0, Math.max(0, maxCorrect)).map((c) => ({ front: c.front, back: c.back, priority: 1 as const })),
  ];
}
