import { timingSafeEqual } from "node:crypto";

/** Checks `Authorization: Bearer <secret>` against an env var. */
export function checkBearer(req: Request, envName: "INGEST_TOKEN" | "CRON_SECRET"): boolean {
  const secret = process.env[envName];
  if (!secret) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
