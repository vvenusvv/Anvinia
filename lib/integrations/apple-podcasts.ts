import Parser from "rss-parser";

export type Episode = { title: string; show: string; audioUrl: string; durationS: number | null };

type Row = { wrapperType?: string; kind?: string; trackId?: number; trackName?: string; collectionName?: string; feedUrl?: string; episodeUrl?: string; trackTimeMillis?: number };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function parseDuration(d: unknown): number | null {
  if (typeof d === "number") return Math.round(d);
  if (typeof d !== "string" || !d.trim()) return null;
  const n = d.split(":").map(Number);
  if (n.some(Number.isNaN)) return null;
  return n.reduce((a, x) => a * 60 + x, 0);
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The show/episode slug in an Apple Podcasts share URL: the path segment just before `/id<digits>`. */
export function appleSlug(url: string): string | null {
  try {
    const segs = new URL(url).pathname.split("/").filter(Boolean);
    const i = segs.findIndex((x) => /^id\d+$/.test(x));
    return i > 0 ? decodeURIComponent(segs[i - 1]) : null;
  } catch {
    return null;
  }
}

/**
 * Finds an Apple Podcasts episode. iTunes lookup returns the newest 200 episodes; older ones are found in the
 * show's feed by title (`title`, when the caller knows it, e.g. from the page).
 */
export async function lookupEpisode(showId: string, episodeId: string, hint: { title?: string; slug?: string } = {}): Promise<Episode> {
  const r = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(showId)}&entity=podcastEpisode&limit=200`, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Apple Podcasts lookup failed (${r.status})`);
  const rows: Row[] = (await r.json()).results ?? [];
  const row = rows.find((x) => String(x.trackId) === String(episodeId));
  const hit = row?.episodeUrl ? row : undefined;
  if (hit) {
    return { title: hit.trackName ?? "", show: hit.collectionName ?? "", audioUrl: hit.episodeUrl!, durationS: hit.trackTimeMillis ? Math.round(hit.trackTimeMillis / 1000) : null };
  }
  const feedUrl = rows.find((x) => x.feedUrl)?.feedUrl;
  const title = row?.trackName ?? hint.title;
  const slug = hint.slug ? slugify(hint.slug) : undefined;
  if (feedUrl && (title || slug)) {
    const feed = await new Parser().parseURL(feedUrl);
    const item = feed.items?.find((i) => i.title && i.enclosure?.url && ((title && norm(i.title) === norm(title)) || (slug && slugify(i.title) === slug)));
    if (item) {
      return { title: item.title!, show: feed.title ?? "", audioUrl: item.enclosure!.url, durationS: parseDuration((item as { itunes?: { duration?: unknown } }).itunes?.duration) };
    }
  }
  throw new Error("Episode not found in the show's feed");
}
