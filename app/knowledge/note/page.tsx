import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, Empty, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/knowledge/ActionButton";
import { AutoRefresh } from "@/components/knowledge/AutoRefresh";
import { CardList } from "@/components/knowledge/CardList";
import { StatusPill } from "@/components/knowledge/StatusPill";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { getNotePage, sourceTitle } from "@/lib/modules/knowledge/queries";
import type { Claim, Verdict } from "@/lib/modules/knowledge/check-logic";
import { checkNote } from "@/app/actions";

export const dynamic = "force-dynamic";

const VERDICT: Record<Verdict, { mark: string; word: string; tone: string }> = {
  correct: { mark: "✓", word: "Correct", tone: "text-ink" },
  wrong: { mark: "✗", word: "Wrong", tone: "text-press" },
  unsupported: { mark: "?", word: "Not in the source", tone: "text-ink-2" },
  unverified: { mark: "○", word: "Couldn't verify", tone: "text-ink-2" },
};

function ClaimItem({ c }: { c: Claim }) {
  const v = VERDICT[c.verdict] ?? VERDICT.unverified;
  return (
    <li className="flex gap-3 py-3">
      <span aria-hidden className={`w-6 flex-none text-center font-serif text-xl leading-6 font-bold ${v.tone}`}>{v.mark}</span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold break-words">{c.text}</p>
        <p className={`text-xs font-bold ${v.tone}`}>{v.word}</p>
        {c.explanation && <p className="text-sm break-words text-ink-2">{c.explanation}</p>}
        {c.quote && (
          <blockquote className="border-l-2 border-ink pl-3 font-serif text-sm break-words italic">&ldquo;{c.quote}&rdquo;</blockquote>
        )}
        {(c.links?.length ?? 0) > 0 && (
          <ul className="flex flex-wrap gap-x-3">
            {c.links!.map((l) => (
              <li key={l.url} className="min-w-0">
                <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-xs font-semibold break-all text-press underline">{l.title || l.url}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export default async function NoteCheckPage({ searchParams }: { searchParams: Promise<{ path?: string | string[] }> }) {
  const sp = await searchParams;
  const path = (Array.isArray(sp.path) ? sp.path[0] : sp.path)?.trim();
  if (!path) notFound();
  const { title, check, result, cards, source, notConnected } = await getNotePage(path);
  const st = await getSettings();
  const today = todayIn(st.timezone);
  const short = new Intl.DateTimeFormat(st.locale, { timeZone: st.timezone, day: "numeric", month: "short", year: "numeric" });
  const day = new Intl.DateTimeFormat(st.locale, { timeZone: "UTC", day: "numeric", month: "short" });
  const dueLabel = (iso: string) => (iso <= today ? "due" : `due ${day.format(new Date(`${iso}T00:00:00Z`))}`);
  const working = !!check && (check.status === "queued" || check.status === "working");
  const canCheck = notConnected.length === 0 && !working;
  const claims = result?.claims ?? [];
  const missed = result?.missed ?? [];

  return (
    <>
      <AutoRefresh active={working} />
      <Link href="/knowledge?tab=notes" className="btn btn-ghost mb-4"><ArrowLeft size={16} aria-hidden /> Notes</Link>
      <PageHeader title={title} action={canCheck ? (
        <ActionButton action={checkNote.bind(null, path)} className="btn" pendingLabel="Starting…">{check ? "Check again" : "Check"}</ActionButton>
      ) : undefined} />
      <div className="-mt-4 mb-6 space-y-1 text-sm text-ink-2">
        <p className="text-xs break-words">{path}</p>
        {notConnected.length > 0 && (
          <p role="status">Not connected: {notConnected.join(", ")}. <Link href="/settings" className="font-semibold text-press underline">Settings</Link></p>
        )}
        {check && (
          <p className="flex flex-wrap items-center gap-x-3">
            <StatusPill status={working ? "working" : check.status} detail={working ? "checking" : null} />
            {check.checkedAt && <span className="tabular">{short.format(check.checkedAt)}</span>}
            {check.mode && !working && <span>{check.mode === "source" ? "against the source" : "with a web search"}</span>}
            {source && <Link href={`/knowledge/source/${source.id}`} className="inline-flex min-h-11 items-center text-ink hover:underline">Source:&nbsp;<span className="font-semibold">{sourceTitle(source)}</span></Link>}
          </p>
        )}
      </div>

      {!check ? <Empty>Not checked</Empty> : (
        <div className="space-y-8">
          {(result?.error || result?.sourceNote || result?.markSkipped) && (
            <div className="space-y-1 text-sm">
              {result?.error && <p role="alert" className="text-press">{result.error}</p>}
              {result?.sourceNote && <p className="text-ink-2">{result.sourceNote}</p>}
              {result?.markSkipped && <p className="text-ink-2">Couldn&apos;t add the checked date to the note</p>}
            </div>
          )}

          <Card title="Claims" action={claims.length ? <span className="tabular text-xs text-ink-2">{claims.length}</span> : undefined}>
            {claims.length ? <ul className="divide-hair">{claims.map((c, i) => <ClaimItem key={i} c={c} />)}</ul>
              : <Empty>{working ? "Checking…" : "No claims"}</Empty>}
          </Card>

          {missed.length > 0 && (
            <Card title="Missed">
              <ul className="divide-hair">
                {missed.map((m, i) => <li key={i} className="py-2 text-sm break-words">{m.point}</li>)}
              </ul>
            </Card>
          )}

          <Card title="Cards made">
            <CardList cards={cards} dueLabel={dueLabel} />
          </Card>
        </div>
      )}
    </>
  );
}
