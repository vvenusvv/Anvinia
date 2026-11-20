import { z } from "zod";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { looseDate, money, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { dedupeHash } from "@/lib/modules/finance/logic";
import { formatMoney } from "@/lib/format";

// Called by the iOS Shortcuts "Transaction" automation (Wallet / Apple Pay).
const Body = z.object({
  amount: money,
  merchant: z.string().default(""),
  name: z.string().optional(),         // card name from Shortcuts
  cardNumber: z.union([z.string(), z.number()]).optional().transform((v) => (v == null ? "" : String(v).replace(/\D/g, "").slice(-4))), // full number or last 4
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
    const [c] = await db.select().from(schema.categories).where(sql`lower(${schema.categories.name}) = ${b.category.toLowerCase()}`);
    categoryId = c?.id ?? null;
  }
  const wallet = (b.name ?? "").toLowerCase();
  const cards = await db.select().from(schema.cards);
  const card = (b.cardNumber && cards.find((c) => c.last4 === b.cardNumber))
    || (wallet ? cards.find((c) => wallet.includes(c.name.toLowerCase()) || (c.last4 && wallet.includes(c.last4))) : undefined);
  const currency = b.currency ?? s.currency;
  // The Shortcut sends no time: only a resend within the same minute is a duplicate, not a second coffee later on.
  const hash = dedupeHash({ date, amount, type, description }, new Date().toISOString().slice(0, 16));
  const row = { date, amount: amount.toFixed(2), type, description, merchant: b.merchant || null, categoryId, cardId: card?.id ?? null, currency, source: "shortcut" as const, dedupeHash: hash };
  const [ins] = await db.insert(schema.transactions).values(row).onConflictDoNothing().returning({ id: schema.transactions.id });
  // A duplicate still returns its id, so the Shortcut can (re)set its category.
  const id = ins?.id ?? (await db.select({ id: schema.transactions.id }).from(schema.transactions).where(eq(schema.transactions.dedupeHash, hash)))[0]?.id ?? null;
  // For the Shortcut's "Choose from List": categories of the same kind, and a ready-made prompt.
  const categories = (await db.select().from(schema.categories).where(eq(schema.categories.kind, type)).orderBy(asc(schema.categories.name))).map((c) => c.name);
  const price = formatMoney(amount, currency, s.locale);
  return Response.json({
    ok: true, id, duplicate: !ins,
    transaction: { id, date, type, amount, currency, merchant: description, card: card ? (card.last4 ? `${card.name} ·${card.last4}` : card.name) : null },
    prompt: [price, description, card?.name].filter(Boolean).join(" · "),
    categories,
  });
}
