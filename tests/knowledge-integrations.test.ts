import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const parseURL = vi.fn();
vi.mock("rss-parser", () => ({ default: class { parseURL = parseURL; } }));

import { lookupEpisode } from "@/lib/integrations/apple-podcasts";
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
    await expect(lookupEpisode("1", "99", "Wanted Episode")).resolves.toEqual({ title: "Wanted Episode", show: "Show", audioUrl: "https://w.mp3", durationS: 3661 });
  });
  it("errors when nothing matches", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ results: [{ kind: "podcast", feedUrl: "https://feed" }] })));
    parseURL.mockResolvedValue({ title: "Show", items: [] });
    await expect(lookupEpisode("1", "99", "x")).rejects.toThrow("Episode not found in the show's feed");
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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ content: Buffer.from("héllo").toString("base64"), sha: "s" })));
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
