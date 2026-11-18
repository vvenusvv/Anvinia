import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { readJson } from "@/lib/ingest";

// Second step of the Wallet Shortcut: sets the category chosen in its pop-up.
const Body = z.object({ id: z.coerce.number().int().positive(), category: z.string().trim().min(1) });

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const { id, category } = parsed.data;
  const db = await getDb();
  const [cat] = await db.select().from(schema.categories).where(sql`lower(${schema.categories.name}) = ${category.toLowerCase()}`);
  if (!cat) return Response.json({ error: `No category named "${category}"` }, { status: 404 });
  const [tx] = await db.update(schema.transactions).set({ categoryId: cat.id }).where(eq(schema.transactions.id, id)).returning({ id: schema.transactions.id });
  if (!tx) return Response.json({ error: `No transaction ${id}` }, { status: 404 });
  return Response.json({ ok: true, id, category: cat.name });
}
