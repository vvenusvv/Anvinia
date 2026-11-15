import { Pool, type PoolConfig } from "pg";

const CONNECTION_ERRORS = /Connection terminated|ECONNRESET|EPIPE|ETIMEDOUT|Query read timeout/i;

function sqlText(arg: unknown): string {
  if (typeof arg === "string") return arg;
  if (arg && typeof arg === "object" && "text" in arg) return String((arg as { text: unknown }).text);
  return "";
}

/** Is it safe to run this query again after this error? */
export function shouldRetry(error: { code?: string; message?: string } | undefined, sql: string): boolean {
  if (!error) return false;
  // Supabase's transaction pooler sometimes cancels a fast query by mistake
  // ("canceling statement due to statement timeout"). A cancelled statement did not run.
  if (error.code === "57014") return true;
  // A dropped connection: only re-run read-only queries, since a write may already have happened.
  return CONNECTION_ERRORS.test(error.message ?? "") && /^\s*(select|with)\b/i.test(sql);
}

/** pg Pool that retries a query once when that's known to be safe. */
export class RetryingPool extends Pool {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query(...args: any[]): any {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const q = (super.query as any).bind(this);
    if (typeof args[args.length - 1] === "function") return q(...args); // callback style: untouched
    const run = () => q(...args) as Promise<unknown>;
    return run().catch((e: { code?: string; message?: string }) => {
      if (shouldRetry(e, sqlText(args[0]))) return run();
      throw e;
    });
  }
}

export function createPool(url: string, extra: PoolConfig = {}) {
  const pool = new RetryingPool({
    connectionString: url,
    max: 3,
    idleTimeoutMillis: 5_000,        // release idle connections quickly between requests
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,           // never wait on a single query longer than this
    ssl: url.includes("supabase") ? { rejectUnauthorized: false } : undefined,
    ...extra,
  });
  pool.on("error", () => { /* an idle connection was dropped; the pool replaces it */ });
  return pool;
}
