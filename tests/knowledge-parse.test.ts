import { describe, expect, it } from "vitest";
import {
  appleIds,
  classifyUrl,
  htmlToText,
  noteSource,
  readFrontmatter,
  setCheckedProp,
} from "@/lib/modules/knowledge/parse";

describe("classifyUrl", () => {
  it("classifies youtube variants", () => {
    const want = { kind: "youtube", normalised: "https://www.youtube.com/watch?v=abc123XYZ_-" };
    for (const u of [
      "https://youtu.be/abc123XYZ_-?si=foo",
      "https://www.youtube.com/watch?v=abc123XYZ_-&utm_source=x&si=y#t=5",
      "https://www.youtube.com/shorts/abc123XYZ_-",
      "https://www.youtube.com/live/abc123XYZ_-?feature=share",
    ]) {
      expect(classifyUrl(u)).toEqual(want);
    }
  });
  it("rejects spotify", () => {
    expect(classifyUrl("https://open.spotify.com/episode/xyz")).toEqual({
      error: "Spotify doesn't share audio — share from Apple Podcasts or YouTube",
    });
  });
  it("rejects non-links", () => {
    expect(classifyUrl("hello")).toEqual({ error: "Not a link" });
    expect(classifyUrl("ftp://a.b/c")).toEqual({ error: "Not a link" });
  });
  it("classifies podcasts, audio and articles and normalises", () => {
    expect(classifyUrl("https://podcasts.apple.com/gb/podcast/s/id1?i=2&utm_source=x")).toEqual({
      kind: "podcast",
      normalised: "https://podcasts.apple.com/gb/podcast/s/id1?i=2",
    });
    expect(classifyUrl("https://a.b/x/ep.MP3?utm_medium=y")).toEqual({
      kind: "audio",
      normalised: "https://a.b/x/ep.MP3",
    });
    expect(classifyUrl("https://a.b/post/?si=1#frag")).toEqual({
      kind: "article",
      normalised: "https://a.b/post",
    });
  });
});

describe("appleIds", () => {
  it("parses regional episode links", () => {
    expect(
      appleIds("https://podcasts.apple.com/gb/podcast/some-show/id1234567890?i=1000654321&utm_source=x"),
    ).toEqual({ showId: "1234567890", episodeId: "1000654321" });
  });
  it("show link without episode", () => {
    expect(appleIds("https://podcasts.apple.com/gb/podcast/some-show/id1234567890")).toEqual({
      error: "Share an episode, not the show",
    });
  });
});

describe("htmlToText", () => {
  it("keeps paragraphs and drops nav", () => {
    const r = htmlToText(
      `<html><head><title>My &amp; Title</title><style>p{}</style></head><body>
      <nav>Menu</nav><header>Head</header><script>var x=1</script>
      <p>First   para &lt;ok&gt;</p><p>Second
      para</p><aside>side</aside><footer>foot</footer></body></html>`,
    );
    expect(r.title).toBe("My & Title");
    expect(r.text).toBe("First para <ok>\n\nSecond para");
  });
  it("falls back to og:title and caps length", () => {
    const r = htmlToText(
      `<meta property="og:title" content="OG"><p>${"a".repeat(300000)}</p>`,
    );
    expect(r.title).toBe("OG");
    expect(r.text.length).toBe(200000);
  });
});

describe("frontmatter", () => {
  it("frontmatter CRLF and quotes", () => {
    const md = '---\r\nsource: "https://a.b/c"\r\n---\r\nbody';
    const fm = readFrontmatter(md);
    expect(fm.eol).toBe("\r\n");
    expect(fm.body).toBe("body");
    expect(noteSource(md)).toBe("https://a.b/c");
  });
  it("source as yaml list", () => {
    expect(noteSource("---\nsource:\n  - 'https://x.y/1'\n  - https://x.y/2\n---\nbody")).toBe(
      "https://x.y/1",
    );
  });
  it("falls back to first link", () => {
    expect(noteSource("---\ntitle: t\n---\nsee [a](https://m.n/o) and https://p.q")).toBe("https://m.n/o");
    expect(noteSource("no front, bare https://p.q/r here")).toBe("https://p.q/r");
    expect(noteSource("nothing")).toBeNull();
  });
  it("returns whole text as body without frontmatter", () => {
    expect(readFrontmatter("hi\r\nthere")).toEqual({ props: {}, body: "hi\r\nthere", eol: "\r\n" });
    expect(readFrontmatter("hi").eol).toBe("\n");
  });
  it("adds frontmatter when missing", () => {
    expect(setCheckedProp("hello\n", "2026-11-26")).toBe("---\nchecked: 2026-11-26\n---\nhello\n");
  });
  it("replaces existing checked", () => {
    const md = "---\ntitle: t\nchecked: 2020-01-01\ntags: x\n---\nbody\n";
    expect(setCheckedProp(md, "2026-11-26")).toBe(
      "---\ntitle: t\nchecked: 2026-11-26\ntags: x\n---\nbody\n",
    );
  });
  it("adds checked to existing frontmatter keeping CRLF", () => {
    expect(setCheckedProp("---\r\ntitle: t\r\n---\r\nbody", "2026-11-26")).toBe(
      "---\r\ntitle: t\r\nchecked: 2026-11-26\r\n---\r\nbody",
    );
    expect(setCheckedProp("a\r\nb", "d")).toBe("---\r\nchecked: d\r\n---\r\na\r\nb");
  });
  it("a leading byte-order mark does not hide the frontmatter", () => {
    const md = "\uFEFF---\nsource: https://e.com/a\n---\nBody";
    expect(readFrontmatter(md)).toMatchObject({ props: { source: "https://e.com/a" }, body: "Body" });
    expect(noteSource(md)).toBe("https://e.com/a");
    expect(setCheckedProp(md, "2026-11-30")).toBe("\uFEFF---\nsource: https://e.com/a\nchecked: 2026-11-30\n---\nBody");
    expect(setCheckedProp("\uFEFFBody", "2026-11-30")).toBe("\uFEFF---\nchecked: 2026-11-30\n---\nBody");
  });
  it("empty frontmatter is not extended over a later --- in the body", () => {
    expect(setCheckedProp("---\n---\nbody\n---\nx", "d")).toBe("---\nchecked: d\n---\nbody\n---\nx");
    expect(setCheckedProp("---\r\n---\r\nbody\r\n---\r\nx", "d")).toBe(
      "---\r\nchecked: d\r\n---\r\nbody\r\n---\r\nx",
    );
    expect(readFrontmatter("---\n---\nbody\n\n---\nmore")).toEqual({
      props: {},
      body: "body\n\n---\nmore",
      eol: "\n",
    });
    expect(readFrontmatter("---\r\n---\r\nb\r\n---\r\nm").body).toBe("b\r\n---\r\nm");
  });
});
