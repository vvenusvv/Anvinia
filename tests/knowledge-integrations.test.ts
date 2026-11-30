import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const parseURL = vi.fn();
vi.mock("rss-parser", () => ({ default: class { parseURL = parseURL; } }));

import { appleSlug, lookupEpisode } from "@/lib/integrations/apple-podcasts";
import { uploadFromUrl } from "@/lib/integrations/gemini-files";
import { listMarkdown, readFile, upsertFile } from "@/lib/integrations/github";
import { linksFromIndexes } from "@/lib/modules/knowledge/prompts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
beforeEach(() => {
  process.env.GITHUB_TOKEN = "t";
  process.env.OBSIDIAN_REPO = "o/vault";
});
afterEach(() => { vi.unstubAllGlobals(); parseURL.mockReset(); });

describe("lookupEpisode", () => {
  it("matches trackId", async () => {
    const fetch = vi.fn().mockResolvedValue(json({ results: [
      { wrapperType: "track", kind: "podcast", collectionName: "Show", feedUrl: "https://feed" },
      { trackId: 22, trackName: "Ep", collectionName: "Show", episodeUrl: "https://a.mp3", trackTimeMillis: 61000 },
    ] }));
    vi.stubGlobal("fetch", fetch);
    expect(await lookupEpisode("1", "22")).toEqual({ title: "Ep", show: "Show", audioUrl: "https://a.mp3", durationS: 61 });
    expect(fetch.mock.calls[0][0]).toBe("https://itunes.apple.com/lookup?id=1&entity=podcastEpisode&limit=200");
  });
  it("falls back to feed title", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ results: [
      { wrapperType: "track", kind: "podcast", collectionName: "Show", feedUrl: "https://feed" },
      { trackId: 5, trackName: "Other", episodeUrl: "https://o.mp3" },
    ] })));
    parseURL.mockResolvedValue({ title: "Show", items: [
      { title: "Other", enclosure: { url: "https://o.mp3" } },
      { title: "Wanted Episode", enclosure: { url: "https://w.mp3" }, itunes: { duration: "1:01:01" } },
    ] });
    // trackId 99 not in results: apple's own 200 cap; the title comes from the caller via the feed lookup by id
    await expect(lookupEpisode("1", "99", { title: "Wanted Episode" })).resolves.toEqual({ title: "Wanted Episode", show: "Show", audioUrl: "https://w.mp3", durationS: 3661 });
  });
  it("errors when nothing matches", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ results: [{ kind: "podcast", feedUrl: "https://feed" }] })));
    parseURL.mockResolvedValue({ title: "Show", items: [] });
    await expect(lookupEpisode("1", "99", { title: "x" })).rejects.toThrow("Episode not found in the show's feed");
  });
});

describe("vault", () => {
  it("listMarkdown filters folder and extension", async () => {
    const fetch = vi.fn().mockResolvedValue(json({ tree: [
      { path: "Knowledge/a.md", type: "blob", sha: "1" },
      { path: "Knowledge/sub/b.md", type: "blob", sha: "2" },
      { path: "Knowledge/c.png", type: "blob", sha: "3" },
      { path: "Other/d.md", type: "blob", sha: "4" },
      { path: "Knowledge2/e.md", type: "blob", sha: "5" },
      { path: "Knowledge/sub", type: "tree", sha: "6" },
    ] }));
    vi.stubGlobal("fetch", fetch);
    expect(await listMarkdown("Knowledge")).toEqual([{ path: "Knowledge/a.md", sha: "1" }, { path: "Knowledge/sub/b.md", sha: "2" }]);
    expect(fetch.mock.calls[0][0]).toContain("/repos/o/vault/git/trees/main?recursive=1");
  });
  it("readFile decodes content", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ type: "file", encoding: "base64", content: Buffer.from("héllo").toString("base64"), sha: "s" })));
    expect(await readFile("a.md")).toEqual({ content: "héllo", sha: "s" });
  });
  it("upsertFile returns conflict on 409", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("conflict", { status: 409 }));
    vi.stubGlobal("fetch", fetch);
    expect(await upsertFile("a.md", "x", "m", "oldsha")).toBe("conflict");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body).sha).toBe("oldsha");
  });
  it("upsertFile returns conflict on 422 and ok on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("x", { status: 422 })));
    expect(await upsertFile("a.md", "x", "m", "s")).toBe("conflict");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({})));
    expect(await upsertFile("a.md", "x", "m", "s")).toBe("ok");
  });
  it("upsertFile without sha looks it up first and throws on other errors", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ sha: "found" })).mockResolvedValueOnce(new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetch);
    await expect(upsertFile("a.md", "x", "m")).rejects.toThrow("GitHub 500");
    expect(JSON.parse(fetch.mock.calls[1][1].body).sha).toBe("found");
  });
});

describe("linksFromIndexes", () => {
  it("maps indexes to urls and drops bad ones", () => {
    const urls = [{ title: "A", url: "https://a" }, { title: "B", url: "https://b" }];
    const r = linksFromIndexes({ claims: [{ text: "t", verdict: "correct", explanation: "e", links: [1, 7, 0] }], missed: [] }, urls);
    expect(r.claims[0].links).toEqual([urls[1], urls[0]]);
  });
});

describe("lookupEpisode slug and row title", () => {
  const feed = { title: "Show", items: [{ title: "The Sleep Episode!", enclosure: { url: "https://s.mp3" } }] };
  it("appleSlug reads the segment before /id", () => {
    expect(appleSlug("https://podcasts.apple.com/gb/podcast/the-sleep-episode/id123?i=456")).toBe("the-sleep-episode");
    expect(appleSlug("https://example.com/nothing")).toBeNull();
  });
  it("matches the feed by slug when no title is known", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ results: [{ kind: "podcast", feedUrl: "https://feed" }] })));
    parseURL.mockResolvedValue(feed);
    expect((await lookupEpisode("1", "9", { slug: "the-sleep-episode" })).audioUrl).toBe("https://s.mp3");
  });
  it("uses the trackId row's name when it has no audio url", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ results: [{ kind: "podcast", feedUrl: "https://feed" }, { trackId: 9, trackName: "the sleep episode!" }] })));
    parseURL.mockResolvedValue(feed);
    expect((await lookupEpisode("1", "9")).audioUrl).toBe("https://s.mp3");
  });
});

describe("readFile guards", () => {
  it("rejects files over 1 MB and directories", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ type: "file", encoding: "none", content: "", sha: "s" })));
    await expect(readFile("big.md")).rejects.toThrow("too large");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json([{ name: "a" }])));
    await expect(readFile("dir")).rejects.toThrow("Not a file");
  });
});

describe("uploadFromUrl cap", () => {
  it("aborts and cancels when a source without content-length passes 300 MB", async () => {
    process.env.GEMINI_API_KEY = "k";
    const cancel = vi.fn();
    const chunk = new Uint8Array(100 * 1024 * 1024);
    let n = 0;
    const body = new ReadableStream({ pull(c) { c.enqueue(chunk); n++; }, cancel });
    const fetch = vi.fn().mockResolvedValue(new Response(body));
    vi.stubGlobal("fetch", fetch);
    await expect(uploadFromUrl("https://a/x.mp3", "audio/mpeg")).rejects.toThrow("too large");
    expect(cancel).toHaveBeenCalled();
    expect(n).toBeLessThan(6);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
