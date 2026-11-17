import { describe, expect, it } from "vitest";
import { checkBearer } from "@/lib/auth/token";

process.env.INGEST_TOKEN = "secret123";
const req = (auth?: string) => new Request("https://x/api", { method: "POST", headers: auth ? { authorization: auth } : {} });

describe("ingest token", () => {
  it("accepts the header", () => {
    expect(checkBearer(req("Bearer secret123"), "INGEST_TOKEN")).toBe(true);
    expect(checkBearer(req("Bearer wrong"), "INGEST_TOKEN")).toBe(false);
  });
  it("accepts a body token, ignoring pasted whitespace", () => {
    expect(checkBearer(req(), "INGEST_TOKEN", { token: "secret123\n" })).toBe(true);
    expect(checkBearer(req(), "INGEST_TOKEN", { token: "nope" })).toBe(false);
    expect(checkBearer(req(), "INGEST_TOKEN", null)).toBe(false);
    expect(checkBearer(req(), "INGEST_TOKEN", {})).toBe(false);
  });
});
