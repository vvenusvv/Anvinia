import { afterEach, describe, expect, it, vi } from "vitest";
import { generateGrounded, generateJson, summariseNewsGemini, summariseTrendsGemini } from "@/lib/integrations/gemini";

const items = [
  { title: "A", url: "https://a", source: "BBC", snippet: "a" },
  { title: "B", url: "https://b", source: "BBC", snippet: "b" },
];

afterEach(() => vi.unstubAllGlobals());

describe("Gemini news summary", () => {
  it("maps picks back to feed items and drops bad indexes", async () => {
    process.env.GEMINI_API_KEY = "test";
    const out = { highlight: "H", items: [{ index: 1, summary: "sum B" }, { index: 9, summary: "x" }] };
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] })));
    vi.stubGlobal("fetch", fetch);
    const r = await summariseNewsGemini(items, ["tech"]);
    expect(r.highlight).toBe("H");
    expect(r.items).toEqual([{ ...items[1], summary: "sum B" }]);
    expect(fetch.mock.calls[0][1].headers["x-goog-api-key"]).toBe("test");
    expect(JSON.parse(fetch.mock.calls[0][1].body).generationConfig.thinkingConfig).toEqual({ thinkingLevel: "minimal" });
  });
  it("surfaces API errors (after one retry without thinkingConfig)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify({ error: { message: "API key not valid" } }), { status: 400 })));
    await expect(summariseNewsGemini(items, [])).rejects.toThrow("Gemini 400: API key not valid");
  });
});

describe("Gemini timeout", () => {
  it("names the model and the wait", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Object.assign(new Error("aborted"), { name: "TimeoutError" })));
    await expect(summariseNewsGemini(items, [])).rejects.toThrow(/Gemini \(gemini-flash-lite-latest\) didn't answer within 40s/);
  });
});

describe("Gemini weekly trends", () => {
  it("sends the trends schema and maps indices back to stored items", async () => {
    process.env.GEMINI_API_KEY = "test";
    const src = [
      { title: "A", url: "https://a", source: "TLDR AI", snippet: null },
      { title: "B", url: "https://b", source: "Hacker News", snippet: "b" },
    ];
    const out = { trends: [{ title: "T", why: "w", items: [0, 1, 5] }], tools: [1] };
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] })));
    vi.stubGlobal("fetch", fetch);
    const d = await summariseTrendsGemini(src);
    expect(d.trends[0].links.map((l) => l.url)).toEqual(["https://a", "https://b"]);
    expect(d.tools.map((l) => l.url)).toEqual(["https://b"]);
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.generationConfig.responseSchema.required).toEqual(["trends", "tools"]);
  });
});

describe("Gemini busy", () => {
  it("retries once after a 503", async () => {
    vi.useFakeTimers();
    const ok = { highlight: "H", items: [] };
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "high demand" } }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ok) }] } }] })));
    vi.stubGlobal("fetch", fetch);
    const p = summariseNewsGemini(items, []);
    await vi.advanceTimersByTimeAsync(3000);
    expect((await p).highlight).toBe("H");
    expect(fetch).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("Gemini knowledge calls", () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body));
  it("generateJson sends file parts and honours timeoutS", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fetch = vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] }));
    vi.stubGlobal("fetch", fetch);
    const parts = [{ fileData: { fileUri: "https://g/files/x", mimeType: "audio/mpeg" } }, { text: "go" }];
    expect(await generateJson("sys", parts, { type: "OBJECT" }, { timeoutS: 240 })).toEqual({ a: 1 });
    expect(JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts).toEqual(parts);
  });
  it("generateJson passes videoMetadata parts and extra generationConfig through", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fetch = vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }));
    vi.stubGlobal("fetch", fetch);
    const parts = [{ fileData: { fileUri: "https://www.youtube.com/watch?v=abc" }, videoMetadata: { startOffset: "1200s", endOffset: "2400s" } }, { text: "go" }];
    await generateJson("sys", parts, { type: "OBJECT" }, { generationConfig: { mediaResolution: "MEDIA_RESOLUTION_LOW" } });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.contents[0].parts).toEqual(parts);
    expect(body.generationConfig).toMatchObject({ responseMimeType: "application/json", responseSchema: { type: "OBJECT" }, mediaResolution: "MEDIA_RESOLUTION_LOW" });
  });
  it("generateJson still accepts a plain string prompt", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fetch = vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }));
    vi.stubGlobal("fetch", fetch);
    await generateJson("sys", "hello", { type: "OBJECT" });
    expect(JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts).toEqual([{ text: "hello" }]);
  });
  it("generateGrounded returns grounding urls", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fetch = vi.fn().mockResolvedValue(ok({ candidates: [{
      content: { parts: [{ text: "answer" }] },
      groundingMetadata: { groundingChunks: [{ web: { uri: "https://a.com", title: "A" } }, { web: { uri: "https://b.com", title: "B" } }, {}] },
    }] }));
    vi.stubGlobal("fetch", fetch);
    const r = await generateGrounded("sys", "q");
    expect(r).toEqual({ text: "answer", urls: [{ title: "A", url: "https://a.com" }, { title: "B", url: "https://b.com" }] });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.tools).toEqual([{ google_search: {} }]);
    expect(body.generationConfig?.responseSchema).toBeUndefined();
  });
});
