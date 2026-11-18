import { describe, expect, it } from "vitest";
import { readJson } from "@/lib/integrations/gmail";

describe("readJson", () => {
  it("parses a normal reply", async () => {
    expect(await readJson(new Response('{"a":1}'), "X")).toEqual({ a: 1 });
  });
  it("names the status on an empty error reply", async () => {
    await expect(readJson(new Response("", { status: 401 }), "Gmail list")).rejects.toThrow("Gmail list 401 (empty reply)");
  });
  it("includes Google's error text", async () => {
    await expect(readJson(new Response('{"error":"invalid_grant"}', { status: 400 }), "Google OAuth")).rejects.toThrow("invalid_grant");
  });
  it("names the status on an empty success reply", async () => {
    await expect(readJson(new Response("", { status: 200 }), "X")).rejects.toThrow("X 200: empty reply");
  });
});
