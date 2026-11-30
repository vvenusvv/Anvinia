import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
const { middleware } = await import("@/middleware");

const isRedirect = async (p: string) => (await middleware(new NextRequest(`https://app.test${p}`))).headers.get("location");

describe("middleware public paths", () => {
  it("lets only the worker route through without a login", async () => {
    expect(await isRedirect("/api/knowledge/work")).toBeNull();
    expect(await isRedirect("/api/knowledge/work/x")).toMatch(/\/login$/);
    expect(await isRedirect("/api/knowledge/other")).toMatch(/\/login$/);
    expect(await isRedirect("/knowledge")).toMatch(/\/login$/);
  });
});
