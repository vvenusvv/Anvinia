import { afterEach, describe, expect, it, vi } from "vitest";
import { summariseNewsGemini } from "@/lib/integrations/gemini";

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
