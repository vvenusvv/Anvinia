import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Trash2, Upload, Repeat2, CreditCard, Plus, ListOrdered } from "lucide-react";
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
} from "@/app/actions";
import { StatementUpload } from "./StatementUpload";

export const dynamic = "force-dynamic";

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
  const monthLabel = new Intl.DateTimeFormat(s.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${viewDay}T00:00:00Z`));
  const maxCat = Math.max(1, ...sum.byCategory.map((c) => c.total));

  return (
    <>
      <PageHeader title="Finance" subtitle={monthLabel} action={
        <div className="glass glass-pill flex items-center gap-1 p-1 text-sm">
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
          <form action={addTransaction} className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select name="type" className="field" defaultValue="expense">
              <option value="expense">Expense</option><option value="income">Income</option>
            </select>
            <input name="amount" type="number" step="0.01" min="0" inputMode="decimal" placeholder="Amount" className="field" required />
            <input name="date" type="date" defaultValue={isCurrent ? today : viewDay} className="field col-span-2" />
            <input name="description" placeholder="Description" className="field col-span-2" />
            <select name="categoryId" className="field col-span-2" defaultValue="">
              <option value="">No category</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="fixed" /> Fixed cost</label>
            <button className="btn sm:col-span-3"><Plus size={16} /> Add</button>
          </form>
          {txs.length ? (
            <ul className="divide-hair max-h-[28rem] overflow-y-auto text-sm">
              {txs.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="muted w-14 shrink-0 text-xs">{formatDay(t.date, s.locale, { day: "numeric", month: "short" })}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{t.description || "—"}</span>
                    <span className="muted text-xs">{t.category ?? "Uncategorised"}{t.fixed ? " · fixed" : ""}{t.source !== "manual" ? ` · ${t.source}` : ""}</span>
                  </span>
                  <span className={`tabular font-semibold ${t.type === "income" ? "text-income" : "text-expense"}`}>{t.type === "income" ? "+" : "−"}{money(t.amount)}</span>
                  <form action={deleteTransaction.bind(null, t.id)}><button className="muted p-1 hover:text-expense" aria-label="Delete"><Trash2 size={14} /></button></form>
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
                    <div className="mt-1 h-2 rounded-full bg-[var(--hairline)]">
                      <div className="h-2 rounded-full bg-accent" style={{ width: `${(c.total / maxCat) * 100}%` }} />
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
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select name="categoryId" className="field max-w-60" defaultValue="">
                <option value="">No category</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button className="btn">Add selected</button>
            </div>
          </form>
        </Card>
      ))}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Subscriptions" icon={<Repeat2 size={16} />} action={<Badge tone="accent">{money(ov.subscriptionMonthly)}/mo</Badge>}>
          <ul className="divide-hair text-sm">
            {ov.subscriptions.map((x) => (
              <li key={x.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="hover:underline">{x.name}</a> : x.name}</span>
                  <span className="muted text-xs">{money(x.amount)} {x.cycle} · next {formatDay(x.nextBillDate, s.locale)}</span>
                </span>
                {x.status !== "active" && <Badge tone="warn">{x.status}</Badge>}
                <form action={setSubscriptionStatus.bind(null, x.id, x.status === "active" ? "paused" : "active")}>
                  <button className="btn btn-ghost btn-sm">{x.status === "active" ? "Pause" : "Resume"}</button>
                </form>
                <form action={deleteSubscription.bind(null, x.id)}><button className="muted p-1 hover:text-expense" aria-label="Delete"><Trash2 size={14} /></button></form>
              </li>
            ))}
            {!ov.subscriptions.length && <Empty>No subscriptions</Empty>}
          </ul>
          <details className="mt-2">
            <summary className="btn btn-ghost btn-sm"><Plus size={14} /> Add subscription</summary>
            <form action={addSubscription} className="mt-3 grid grid-cols-2 gap-2">
              <input name="name" placeholder="Name (e.g. Netflix)" className="field col-span-2" required />
              <input name="amount" type="number" step="0.01" min="0" placeholder="Amount" className="field" required />
              <select name="cycle" className="field" defaultValue="monthly">
                <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option>
              </select>
              <div><label className="label">Next bill</label><input name="nextBillDate" type="date" defaultValue={today} className="field" required /></div>
              <div><label className="label">Manage URL</label><input name="url" type="url" placeholder="https://" className="field" /></div>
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
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    {st.done ? <Badge tone="good">paid off</Badge> : <span className="tabular text-xs">{money(st.monthly)}/mo</span>}
                    <form action={deleteInstalment.bind(null, p.id)}><button className="muted p-1 hover:text-expense" aria-label="Delete"><Trash2 size={14} /></button></form>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-[var(--hairline)]">
                    <div className="h-2 rounded-full bg-income" style={{ width: `${(st.paid / p.monthsTotal) * 100}%` }} />
                  </div>
                  <div className="muted mt-1 flex justify-between text-xs">
                    <span>{st.paid}/{p.monthsTotal} paid · {money(st.remainingBalance)} left</span>
                    {st.nextDue && <span>next {formatDay(st.nextDue, s.locale)}</span>}
                  </div>
                </li>
              );
            })}
            {!ov.instalments.length && <Empty>No instalment plans</Empty>}
          </ul>
          <details className="mt-2">
            <summary className="btn btn-ghost btn-sm"><Plus size={14} /> Add instalment plan</summary>
            <form action={addInstalment} className="mt-3 grid grid-cols-2 gap-2">
              <input name="name" placeholder="Name (e.g. iPhone 17)" className="field col-span-2" required />
              <div><label className="label">Total amount</label><input name="principal" type="number" step="0.01" min="0" className="field" required /></div>
              <div><label className="label">Monthly payment</label><input name="monthlyAmount" type="number" step="0.01" min="0" className="field" required /></div>
              <div><label className="label">Start date</label><input name="startDate" type="date" defaultValue={today} className="field" required /></div>
              <div><label className="label">Due day of month</label><input name="dueDay" type="number" min="1" max="31" defaultValue={Number(today.slice(8))} className="field" required /></div>
              <div className="col-span-2"><label className="label">Number of months</label><input name="monthsTotal" type="number" min="1" max="600" defaultValue={12} className="field" required /></div>
              <button className="btn col-span-2">Save</button>
            </form>
          </details>
        </Card>
      </div>
    </>
  );
}
