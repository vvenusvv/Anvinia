import Parser from "rss-parser";

export type FeedItem = { title: string; url: string; source: string; published?: string; snippet?: string };

const parser = new Parser({ timeout: 10_000 });

export async function fetchFeeds(urls: string[], perFeed = 8): Promise<FeedItem[]> {
  const results = await Promise.allSettled(urls.map((u) => parser.parseURL(u)));
  const items: FeedItem[] = [];
  results.forEach((r) => {
    if (r.status !== "fulfilled") return;
    const source = r.value.title?.replace(/ - .*$/, "") ?? "News";
    for (const it of r.value.items.slice(0, perFeed)) {
      if (!it.link || !it.title) continue;
      items.push({ title: it.title.trim(), url: it.link, source, published: it.isoDate, snippet: it.contentSnippet?.slice(0, 400) });
    }
  });
  return items;
}
