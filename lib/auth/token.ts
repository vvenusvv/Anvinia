import { timingSafeEqual } from "node:crypto";

/**
 * Checks `Authorization: Bearer <secret>` (or a `token` field in the JSON body) against an env var.
 * The body field exists because a token pasted into an iOS Shortcuts header can carry an invisible
 * line break, and iOS then drops the request ("network connection lost").
 */
export function checkBearer(req: Request, envName: "INGEST_TOKEN" | "CRON_SECRET", body?: unknown): boolean {
  const secret = process.env[envName]?.trim();
  if (!secret) return false;
  const fromBody = body && typeof body === "object" && "token" in body ? String((body as { token: unknown }).token) : "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim() || fromBody.trim();
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
