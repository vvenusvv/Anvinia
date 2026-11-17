import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { looseDate, money, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { dedupeHash } from "@/lib/modules/finance/logic";

// Called by the iOS Shortcuts "Transaction" automation (Wallet / Apple Pay).
const Body = z.object({
  amount: money,
  merchant: z.string().default(""),
  name: z.string().optional(),         // card name from Shortcuts
  type: z.enum(["income", "expense"]).optional(),
  date: looseDate,
  category: z.string().optional(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).optional().catch(undefined), // e.g. "JPY"; default home
});

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const b = parsed.data;
  const s = await getSettings();
  const date = b.date ? (b.date.length === 10 ? b.date : todayIn(s.timezone, new Date(b.date))) : todayIn(s.timezone);
  const type = b.type ?? (b.amount < 0 ? "income" : "expense");
  const amount = Math.abs(b.amount);
  const description = b.merchant || b.name || "Apple Pay";

  const db = await getDb();
  let categoryId: number | null = null;
  if (b.category) {
    const [c] = await db.select().from(schema.categories).where(eq(schema.categories.name, b.category));
    categoryId = c?.id ?? null;
  }
  const wallet = (b.name ?? "").toLowerCase();
  const card = wallet ? (await db.select().from(schema.cards)).find((c) => wallet.includes(c.name.toLowerCase()) || (c.last4 && wallet.includes(c.last4))) : undefined;
  const row = { date, amount: amount.toFixed(2), type, description, merchant: b.merchant || null, categoryId, cardId: card?.id ?? null, currency: b.currency ?? s.currency, source: "shortcut" as const, fixed: false, dedupeHash: dedupeHash({ date, amount, type, description }) };
  const [ins] = await db.insert(schema.transactions).values(row).onConflictDoNothing().returning({ id: schema.transactions.id });
  return Response.json({ ok: true, id: ins?.id ?? null, duplicate: !ins });
}
