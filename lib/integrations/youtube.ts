export async function youtubeTitle(url: string): Promise<string> {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`YouTube title lookup failed (${r.status})`);
  const j = await r.json();
  if (!j?.title) throw new Error("YouTube returned no title");
  return j.title as string;
}
