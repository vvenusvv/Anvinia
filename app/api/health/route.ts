import { sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getWeather } from "@/lib/integrations/weather";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Diagnostic page: runs each step with its own time limit and reports how long it
// took or why it failed. Never prints secrets.
async function step(name: string, fn: () => Promise<unknown>, ms = 8000) {
  const t = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const detail = await Promise.race([
      fn(),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${ms / 1000}s`)), ms); }),
    ]);
    return { step: name, ok: true, ms: Date.now() - t, detail };
  } catch (e) {
    const err = e as Error & { code?: string; cause?: Error };
    return { step: name, ok: false, ms: Date.now() - t, error: err.cause?.message ?? err.message, code: err.code };
  } finally { clearTimeout(timer); }
}

function describeDbUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return { set: false };
  try {
    const u = new URL(raw);
    return {
      set: true, protocol: u.protocol, host: u.hostname, port: u.port, database: u.pathname.slice(1), user: u.username,
      passwordLength: decodeURIComponent(u.password).length,
      passwordLooksLikePlaceholder: /^\[.*\]$|YOUR-PASSWORD|YOUR_PASSWORD/i.test(decodeURIComponent(u.password)),
    };
  } catch {
    return { set: true, parseError: "DATABASE_URL is not a valid URL (often a password with @ # / ? characters)" };
  }
}

export async function GET() {
  const results = [];
  results.push({ step: "env", ok: true, detail: { region: process.env.VERCEL_REGION ?? "local", database: describeDbUrl() } });
  results.push(await step("db: connect + SELECT 1", async () => (await getDb()).execute(sql`select 1 as ok`).then(() => "ok")));
  results.push(await step("db: read settings table", async () => {
    const rows = await (await getDb()).select().from(schema.settings);
    return rows.length ? `found (timezone ${rows[0].timezone})` : "table exists, no row yet";
  }));
  results.push(await step("db: count transactions", async () => (await (await getDb()).select({ n: sql<number>`count(*)::int` }).from(schema.transactions))[0].n));
  results.push(await step("weather", () => getWeather(51.5, -0.12, "UTC").then((w) => w.summary), 12_000));
  return Response.json({ allOk: results.every((r) => r.ok), results }, { headers: { "cache-control": "no-store" } });
}
