import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-ingest-"))}`;

const { POST } = await import("@/app/api/ingest/knowledge/route");
const { getDb, schema } = await import("@/lib/db");

const post = (body: unknown, token?: string) =>
  POST(new Request("http://localhost/api/ingest/knowledge", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  }));

beforeEach(() => {
  process.env.INGEST_TOKEN = "secret-token";
  delete process.env.APP_URL;
});

describe("knowledge ingest", () => {
  it("ingest rejects without token", async () => {
    const r = await post({ url: "https://example.com/article" });
    expect(r.status).toBe(401);
    const wrong = await post({ url: "https://example.com/article" }, "nope");
    expect(wrong.status).toBe(401);
  });

  it("ingest accepts url and returns status", async () => {
    const r = await post({ url: "https://example.com/posts/sleep" }, "secret-token");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j).toMatchObject({ id: expect.any(Number), title: expect.any(String), status: "queued" });
    const db = await getDb();
    const jobs = await db.select().from(schema.knowledgeJobs);
    expect(jobs.some((x) => x.kind === "source" && x.refId === j.id && x.step === "fetch")).toBe(true);
  });

  it("ingest accepts pasted text with a title", async () => {
    const r = await post({ text: "Sleep matters. ".repeat(20), title: "Notes on sleep" }, "secret-token");
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ title: "Notes on sleep", status: "queued" });
  });

  it("ingest returns 400 with spotify message", async () => {
    const r = await post({ url: "https://open.spotify.com/episode/abc" }, "secret-token");
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/Spotify/);
  });

  it("ingest returns 400 for a body with neither url nor text", async () => {
    const r = await post({ hello: 1 }, "secret-token");
    expect(r.status).toBe(400);
    expect((await r.json()).error).toEqual(expect.any(String));
  });
});
