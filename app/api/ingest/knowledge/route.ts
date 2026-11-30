import { z } from "zod";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { readJson } from "@/lib/ingest";
import { createSource } from "@/lib/modules/knowledge/source-steps";

export const dynamic = "force-dynamic";

/** The iOS Share sheet sends a link, or text with an optional title. */
const Body = z.union([
  z.object({ url: z.string().trim().min(1) }),
  z.object({ text: z.string().min(1), title: z.string().optional() }),
]);

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: "Send a url, or text with an optional title" }, { status: 400 });
  const b = parsed.data;
  const r = await createSource("url" in b ? { url: b.url } : { text: b.text, title: b.title });
  if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
  return Response.json({ id: r.id, title: r.title, status: r.status });
}
