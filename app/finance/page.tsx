import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Trash2, Upload, Repeat2, CreditCard, Plus, ListOrdered, Wallet } from "lucide-react";
import { Card, PageHeader, Stat, Empty, Badge } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { addMonths, todayIn } from "@/lib/dates";
import { getDb, schema } from "@/lib/db";
import { financeOverview, listCategories, monthTransactions } from "@/lib/modules/finance/queries";
import { monthSummary } from "@/lib/modules/finance/logic";
import { formatDay, formatMoney } from "@/lib/format";
import {
  addTransaction, deleteTransaction, addSubscription, setSubscriptionStatus, deleteSubscription,
  addInstalment, deleteInstalment, addCategory, confirmStatement, discardStatement,
  updateTransaction, updateInstalment, updateSubscription, addCard, updateCard, deleteCard,
} from "@/app/actions";
import { StatementUpload } from "./StatementUpload";

export const dynamic = "force-dynamic";

type Option = { id: number; name: string };

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "HKD", "TWD", "CNY", "SGD", "AUD", "CAD", "KRW", "CHF", "MYR", "THB", "NZD"];

/** Free-text ISO code with suggestions (any code works; converted at the daily rate). */
function CurrencyField({ value }: { value: string }) {
  return (
    <label className="min-w-0"><span className="label">Currency</span>
      <input name="currency" list="currencies" defaultValue={value} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" className="field uppercase" required />
    </label>
  );
}

function Pick({ name, label, options, value, none }: { name: string; label: string; options: Option[]; value?: number | null; none: string }) {
  return (
    <label className="min-w-0"><span className="label">{label}</span>
      <select name={name} className="field" defaultValue={value ?? ""}>
        <option value="">{none}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}

/** Same fields for adding and editing a transaction. */
function TransactionFields({ t, cats, cards, today, home }: {
  t?: { type: string; amount: string; date: string; description: string; categoryId: number | null; cardId: number | null; fixed: boolean; currency: string | null };
  cats: Option[]; cards: Option[]; today: string; home: string;
}) {
  return (
    <>
      <label className="min-w-0"><span className="label">Type</span>
        <select name="type" className="field" defaultValue={t?.type ?? "expense"}><option value="expense">Expense</option><option value="income">Income</option></select>
      </label>
      <CurrencyField value={t?.currency ?? home} />
      <label className="min-w-0"><span className="label">Amount</span>
        <input name="amount" type="number" step="0.01" min="0" inputMode="decimal" defaultValue={t?.amount} className="field" required />
      </label>
      <label className="min-w-0"><span className="label">Date</span>
        <input name="date" type="date" defaultValue={t?.date ?? today} className="field" required />
      </label>
      <label className="col-span-2 min-w-0"><span className="label">Description</span>
        <input name="description" defaultValue={t?.description} className="field" />
      </label>
      <Pick name="categoryId" label="Category" options={cats} value={t?.categoryId} none="No category" />
      <Pick name="cardId" label="Paid with" options={cards} value={t?.cardId} none="No card" />
      <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="fixed" defaultChecked={t?.fixed} /> Fixed cost</label>
    </>
  );
}

function InstalmentFields({ p, cards, today, home }: {
  p?: { name: string; principal: string; monthlyAmount: string; startDate: string; dueDay: number; monthsTotal: number; cardId: number | null; currency: string | null };
  cards: Option[]; today: string; home: string;
}) {
  return (
    <>
      <label className="min-w-0"><span className="label">Name</span><input name="name" defaultValue={p?.name} placeholder="e.g. iPhone 17" className="field" required /></label>
      <CurrencyField value={p?.currency ?? home} />
      <label className="min-w-0"><span className="label">Total amount</span><input name="principal" type="number" step="0.01" min="0" defaultValue={p?.principal} className="field" required /></label>
      <label className="min-w-0"><span className="label">Monthly payment</span><input name="monthlyAmount" type="number" step="0.01" min="0" defaultValue={p?.monthlyAmount} className="field" required /></label>
      <label className="min-w-0"><span className="label">Start date</span><input name="startDate" type="date" defaultValue={p?.startDate ?? today} className="field" required /></label>
      <label className="min-w-0"><span className="label">Number of months</span><input name="monthsTotal" type="number" min="1" max="600" defaultValue={p?.monthsTotal ?? 12} className="field" required /></label>
      <Pick name="cardId" label="Billed to card" options={cards} value={p?.cardId} none="Not on a card" />
      <label className="min-w-0"><span className="label">Due day (if not on a card)</span>
        <input name="dueDay" type="number" min="1" max="31" defaultValue={p?.dueDay ?? Number(today.slice(8))} className="field" required />
      </label>
    </>
  );
}

function SubscriptionFields({ x, cards, today, home }: {
  x?: { name: string; amount: string; cycle: string; nextBillDate: string; url: string | null; cardId: number | null; currency: string | null };
  cards: Option[]; today: string; home: string;
}) {
  return (
    <>
      <label className="col-span-2 min-w-0"><span className="label">Name</span><input name="name" defaultValue={x?.name} placeholder="e.g. Netflix" className="field" required /></label>
      <CurrencyField value={x?.currency ?? home} />
      <label className="min-w-0"><span className="label">Amount</span><input name="amount" type="number" step="0.01" min="0" inputMode="decimal" defaultValue={x?.amount} className="field" required /></label>
      <label className="min-w-0"><span className="label">Every</span>
        <select name="cycle" className="field" defaultValue={x?.cycle ?? "monthly"}>
          <option value="weekly">Week</option><option value="monthly">Month</option><option value="quarterly">Quarter</option><option value="yearly">Year</option>
        </select>
      </label>
      <label className="min-w-0"><span className="label">Next bill</span><input name="nextBillDate" type="date" defaultValue={x?.nextBillDate ?? today} className="field" required /></label>
      <Pick name="cardId" label="Charged to card" options={cards} value={x?.cardId} none="Not on a card" />
      <label className="min-w-0"><span className="label">Manage URL</span><input name="url" type="url" defaultValue={x?.url ?? ""} placeholder="https://" className="field" /></label>
    </>
  );
}

function CardFields({ c }: { c?: { name: string; last4: string | null; statementDay: number; dueDay: number } }) {
  return (
    <>
      <label className="min-w-0"><span className="label">Card name</span><input name="name" defaultValue={c?.name} placeholder="e.g. HSBC Visa" className="field" required /></label>
      <label className="min-w-0"><span className="label">Last 4 digits (optional)</span><input name="last4" defaultValue={c?.last4 ?? ""} inputMode="numeric" pattern="\d{4}" maxLength={4} className="field" /></label>
      <label className="min-w-0"><span className="label">Statement day</span><input name="statementDay" type="number" min="1" max="31" defaultValue={c?.statementDay} className="field" required /></label>
      <label className="min-w-0"><span className="label">Payment due day</span><input name="dueDay" type="number" min="1" max="31" defaultValue={c?.dueDay} className="field" required /></label>
    </>
  );
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const { month } = await searchParams;
  const viewDay = month && /^\d{4}-\d{2}$/.test(month) ? `${month}-01` : today;
  const isCurrent = viewDay.slice(0, 7) === today.slice(0, 7);
  // Instalment/subscription status is always "as of today"; transactions follow the selected month.
  const [ov, txs, cats, pending] = await Promise.all([
    financeOverview(today),
    monthTransactions(viewDay),
    listCategories(),
    getDb().then((db) => db.select().from(schema.statementImports).where(eq(schema.statementImports.status, "pending")).orderBy(desc(schema.statementImports.id))),
  ]);
  const sum = monthSummary(txs);
  const money = (v: number | string) => formatMoney(v, s.currency, s.locale);
  /** Home amount, or the entered foreign amount with its converted value. */
  const shown = (x: { foreign: boolean; fxMissing: boolean; currency: string | null }, home: number | string, orig: number | string) =>
    x.foreign && x.currency ? `${formatMoney(orig, x.currency, s.locale)}${x.fxMissing ? " (no rate)" : ` ≈ ${money(home)}`}` : money(home);
  const monthLabel = new Intl.DateTimeFormat(s.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${viewDay}T00:00:00Z`));
  const maxCat = Math.max(1, ...sum.byCategory.map((c) => c.total));
  const cardOptions = ov.cards.map((c) => ({ id: c.id, name: c.last4 ? `${c.name} ·${c.last4}` : c.name }));

  return (
    <>
      <datalist id="currencies">{[s.currency, ...CURRENCIES.filter((c) => c !== s.currency)].map((c) => <option key={c} value={c} />)}</datalist>
      <PageHeader title="Finance" subtitle={monthLabel} action={
        <div className="panel flex items-center gap-1 p-1 text-sm">
          <Link className="btn btn-ghost btn-sm" href={`/finance?month=${addMonths(viewDay, -1).slice(0, 7)}`}>‹</Link>
          {!isCurrent && <Link className="btn btn-ghost btn-sm" href="/finance">This month</Link>}
          <Link className="btn btn-ghost btn-sm" href={`/finance?month=${addMonths(viewDay, 1).slice(0, 7)}`}>›</Link>
        </div>
      } />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Income" value={money(sum.income)} tone="income" />
        <Stat label="Expenditure" value={money(sum.expense)} tone="expense" hint={`Fixed ${money(sum.fixed)} · Variable ${money(sum.variable)}`} />
        <Stat label="Net" value={money(sum.net)} tone={sum.net >= 0 ? "income" : "expense"} />
        <Stat label="Repayments (as of today)" value={money(ov.repayment.dueToDate)} hint={`${money(ov.repayment.total)} this month · ${money(ov.repayment.upcoming)} to come`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Transactions" icon={<ListOrdered size={16} />}>
          <form action={addTransaction} className="mb-4 grid grid-cols-2 gap-2">
            <TransactionFields cats={cats} cards={cardOptions} today={isCurrent ? today : viewDay} home={s.currency} />
            <button className="btn col-span-2"><Plus size={16} /> Add</button>
          </form>
          {txs.length ? (
            <ul className="divide-hair max-h-[28rem] overflow-y-auto text-sm">
              {txs.map((t) => (
                <li key={t.id} className="py-2">
                  <div className="flex items-center gap-3">
                    <span className="muted w-14 shrink-0 text-xs">{formatDay(t.date, s.locale, { day: "numeric", month: "short" })}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{t.description || "—"}</span>
                      <span className="muted text-xs">{t.category ?? "Uncategorised"}{t.card ? ` · ${t.card}` : ""}{t.fixed ? " · fixed" : ""}{t.source !== "manual" ? ` · ${t.source}` : ""}</span>
                    </span>
                    <span className={`tabular font-semibold ${t.type === "income" ? "text-income" : "text-expense"}`}>{t.type === "income" ? "+" : "−"}{shown(t, t.amount, t.orig.amount)}</span>
                    <form action={deleteTransaction.bind(null, t.id)}><button className="muted grid size-9 place-items-center hover:text-expense" aria-label={`Delete ${t.description || "transaction"}`}><Trash2 size={14} /></button></form>
                  </div>
                  <details className="ml-[4.25rem]">
                    <summary className="muted inline-flex min-h-9 items-center text-xs underline">Edit</summary>
                    <form action={updateTransaction.bind(null, t.id)} className="mt-2 mb-2 grid grid-cols-2 gap-2">
                      <TransactionFields t={{ ...t, ...t.orig }} cats={cats} cards={cardOptions} today={today} home={s.currency} />
                      <button className="btn btn-sm col-span-2">Save changes</button>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          ) : <Empty>No transactions in {monthLabel}</Empty>}
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card title="Spending by category">
            {sum.byCategory.length ? (
              <ul className="space-y-2 text-sm">
                {sum.byCategory.map((c) => (
                  <li key={c.name}>
                    <div className="flex justify-between"><span>{c.name}</span><span className="tabular font-semibold">{money(c.total)}</span></div>
                    <div className="mt-1 h-2 bg-[var(--hairline)]">
                      <div className="h-2 bg-accent" style={{ width: `${(c.total / maxCat) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <Empty>No spending yet</Empty>}
            <details className="mt-3">
              <summary className="muted text-xs">Manage categories</summary>
              <form action={addCategory} className="mt-2 grid grid-cols-2 gap-2">
                <input name="name" placeholder="New category" className="field col-span-2" required />
                <select name="kind" className="field"><option value="expense">Expense</option><option value="income">Income</option></select>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="fixed" /> Fixed</label>
                <button className="btn btn-ghost btn-sm col-span-2">Add category</button>
              </form>
              <p className="muted mt-2 text-xs">{cats.map((c) => c.name).join(" · ") || "No categories yet"}</p>
            </details>
          </Card>

          <Card title="Import statement" icon={<Upload size={16} />}>
            <p className="muted mb-3 text-xs">Upload a CSV export (or a PDF statement, read by Claude). Rows already recorded are detected and left unticked.</p>
            <StatementUpload />
          </Card>
        </div>
      </div>

      {pending.map((imp) => (
        <Card key={imp.id} className="mt-4" title={`Review: ${imp.filename}`} icon={<Upload size={16} />}
          action={<form action={discardStatement.bind(null, imp.id)}><button className="btn btn-ghost btn-sm">Discard</button></form>}>
          <form action={confirmStatement}>
            <input type="hidden" name="importId" value={imp.id} />
            <ul className="divide-hair max-h-96 overflow-y-auto text-sm">
              {imp.rows.map((r, i) => (
                <li key={i} className={`flex items-center gap-3 py-1.5 ${r.duplicate ? "opacity-55" : ""}`}>
                  <input type="checkbox" name="row" value={i} defaultChecked={!r.duplicate} className="size-4" />
                  <span className="muted w-20 shrink-0 text-xs">{r.date}</span>
                  <span className="min-w-0 flex-1 truncate">{r.description}</span>
                  {r.duplicate && <Badge>recorded</Badge>}
                  <span className={`tabular font-semibold ${r.type === "income" ? "text-income" : "text-expense"}`}>{r.type === "income" ? "+" : "−"}{money(r.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
              <Pick name="categoryId" label="Category" options={cats} none="No category" />
              <Pick name="cardId" label="Card" options={cardOptions} none="No card" />
              <CurrencyField value={s.currency} />
              <button className="btn">Add selected</button>
            </div>
          </form>
        </Card>
      ))}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Subscriptions" icon={<Repeat2 size={16} />} action={<Badge tone="accent">{money(ov.subscriptionMonthly)}/mo</Badge>}>
          <ul className="divide-hair text-sm">
            {ov.subscriptions.map((x) => (
              <li key={x.id} className="py-2">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="hover:underline">{x.name}</a> : x.name}{x.card && <span className="muted font-normal"> · on {x.card.name}</span>}</span>
                    <span className="muted text-xs">{shown(x, x.amount, x.orig.amount)} {x.cycle} · next {formatDay(x.nextBillDate, s.locale)}</span>
                  </span>
                  {x.status !== "active" && <Badge tone="warn">{x.status}</Badge>}
                  <form action={setSubscriptionStatus.bind(null, x.id, x.status === "active" ? "paused" : "active")}>
                    <button className="btn btn-ghost btn-sm">{x.status === "active" ? "Pause" : "Resume"}</button>
                  </form>
                  <form action={deleteSubscription.bind(null, x.id)}><button className="muted grid size-9 place-items-center hover:text-expense" aria-label={`Delete ${x.name}`}><Trash2 size={14} /></button></form>
                </div>
                <details>
                  <summary className="muted inline-flex min-h-9 items-center text-xs underline">Edit</summary>
                  <form action={updateSubscription.bind(null, x.id)} className="mt-2 mb-2 grid grid-cols-2 gap-2">
                    <SubscriptionFields x={{ ...x, ...x.orig }} cards={cardOptions} today={today} home={s.currency} />
                    <button className="btn btn-sm col-span-2">Save changes</button>
                  </form>
                </details>
              </li>
            ))}
            {!ov.subscriptions.length && <Empty>No subscriptions</Empty>}
          </ul>
          <details className="mt-2">
            <summary className="btn btn-ghost btn-sm"><Plus size={14} /> Add subscription</summary>
            <form action={addSubscription} className="mt-3 grid grid-cols-2 gap-2">
              <SubscriptionFields cards={cardOptions} today={today} home={s.currency} />
              <button className="btn col-span-2">Save</button>
            </form>
          </details>
        </Card>

        <Card title="Instalments" icon={<CreditCard size={16} />} action={<Badge tone="accent">{money(ov.repayment.total)} this month</Badge>}>
          <ul className="divide-hair text-sm">
            {ov.instalments.map((p) => {
              const st = p.status;
              return (
                <li key={p.id} className="py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}{p.card && <span className="muted font-normal"> · on {p.card.name}</span>}</span>
                    {st.done ? <Badge tone="good">paid off</Badge> : <span className="tabular text-xs">{shown(p, st.monthly, p.orig.monthlyAmount)}/mo</span>}
                    <form action={deleteInstalment.bind(null, p.id)}><button className="muted p-1 hover:text-expense" aria-label="Delete"><Trash2 size={14} /></button></form>
                  </div>
                  <div className="mt-1.5 h-2 bg-[var(--hairline)]">
                    <div className="h-2 bg-income" style={{ width: `${(st.paid / p.monthsTotal) * 100}%` }} />
                  </div>
                  <div className="muted mt-1 flex justify-between text-xs">
                    <span>{st.paid}/{p.monthsTotal} paid · {money(st.remainingBalance)} left</span>
                    {st.nextDue && <span>next {formatDay(st.nextDue, s.locale)}</span>}
                  </div>
                  <details>
                    <summary className="muted inline-flex min-h-9 items-center text-xs underline">Edit</summary>
                    <form action={updateInstalment.bind(null, p.id)} className="mt-2 grid grid-cols-2 gap-2">
                      <InstalmentFields p={{ ...p, ...p.orig }} cards={cardOptions} today={today} home={s.currency} />
                      <button className="btn btn-sm col-span-2">Save changes</button>
                    </form>
                  </details>
                </li>
              );
            })}
            {!ov.instalments.length && <Empty>No instalment plans</Empty>}
          </ul>
          <details className="mt-2">
            <summary className="btn btn-ghost btn-sm"><Plus size={14} /> Add instalment plan</summary>
            <form action={addInstalment} className="mt-3 grid grid-cols-2 gap-2">
              <InstalmentFields cards={cardOptions} today={today} home={s.currency} />
              <button className="btn col-span-2">Save</button>
            </form>
          </details>
        </Card>
      </div>
      <Card className="mt-4" title="Credit cards" icon={<Wallet size={16} />}>
        <ul className="divide-hair text-sm">
          {ov.cards.map((c) => (
            <li key={c.id} className="py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 font-medium">{c.name}{c.last4 && <span className="muted font-normal"> ·{c.last4}</span>}</span>
                <span className="muted text-xs">Statement on day {c.statementDay} · due day {c.dueDay}</span>
              </div>
              <dl className="mt-1.5 grid grid-cols-2 gap-x-4 text-xs">
                <div>
                  <dt className="muted">This cycle (closes {formatDay(c.current.end, s.locale)})</dt>
                  <dd className="tabular text-sm font-semibold">{money(c.current.total)}</dd>
                </div>
                <div>
                  <dt className="muted">Last statement · due {formatDay(c.last.due, s.locale)}</dt>
                  <dd className="tabular text-sm font-semibold">{money(c.last.total)}</dd>
                </div>
              </dl>
              <details className="mt-1">
                <summary className="muted inline-flex min-h-9 items-center text-xs underline">Edit</summary>
                <form action={updateCard.bind(null, c.id)} className="mt-2 grid grid-cols-2 gap-2">
                  <CardFields c={c} />
                  <button className="btn btn-sm">Save changes</button>
                </form>
                <form action={deleteCard.bind(null, c.id)} className="mt-2">
                  <button className="btn btn-ghost btn-sm">Delete card (keeps its transactions)</button>
                </form>
              </details>
            </li>
          ))}
          {!ov.cards.length && <Empty>No cards yet</Empty>}
        </ul>
        <details className="mt-2">
          <summary className="btn btn-ghost btn-sm"><Plus size={14} /> Add card</summary>
          <form action={addCard} className="mt-3 grid grid-cols-2 gap-2">
            <CardFields />
            <button className="btn col-span-2">Save</button>
          </form>
        </details>
        <p className="muted mt-3 text-xs">Payments due show in the timetable and daily briefing. Apple Pay purchases are linked automatically when the Wallet card name contains the card name or last 4 digits.</p>
      </Card>
    </>
  );
}
