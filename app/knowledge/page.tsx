import Link from "next/link";
import { Card, Empty, PageHeader } from "@/components/ui";
import { AddSource } from "@/components/knowledge/AddSource";
import { ActionButton } from "@/components/knowledge/ActionButton";
import { AutoRefresh } from "@/components/knowledge/AutoRefresh";
import { StatusPill } from "@/components/knowledge/StatusPill";
import { getSettings } from "@/lib/settings";
import { getKnowledgePage, type Counts, type NoteRow, type SourceRow } from "@/lib/modules/knowledge/queries";
import { checkNote, retrySource } from "@/app/actions";

export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
  youtube: "YouTube", podcast: "Podcast", audio: "Audio", article: "Article", text: "Text", file: "File",
};

function sourceDetail(s: SourceRow): string | null {
  if (s.status === "ready") return `${s.keyPoints} key points`;
  if (s.status === "failed") return s.error;
  return s.progress;
}

function SourceItem({ s }: { s: SourceRow }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <Link href={`/knowledge/source/${s.id}`} className="flex min-h-11 min-w-0 flex-1 basis-60 flex-col justify-center hover:underline">
        <span className="block text-sm font-semibold break-words">{s.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-ink-2">
          <span>{KIND[s.kind] ?? s.kind}</span>
          <StatusPill status={s.status} detail={sourceDetail(s)} />
        </span>
      </Link>
      {s.status === "failed" && (
        s.needsUpload
          ? <span className="text-xs font-semibold text-press">Upload the file again</span>
          : <ActionButton action={retrySource.bind(null, s.id)} pendingLabel="Retrying…">Retry</ActionButton>
      )}
    </li>
  );
}

function Tally({ c }: { c: Counts }) {
  const said = `${c.correct} correct, ${c.wrong} wrong, ${c.unsupported} not in the source, ${c.unverified} couldn't verify${c.missed ? `, ${c.missed} missed` : ""}`;
  return (
    <span className="tabular" title={said}>
      <span aria-hidden>✓{c.correct} ✗{c.wrong} ?{c.unsupported} ○{c.unverified}{c.missed ? ` · ${c.missed} missed` : ""}</span>
      <span className="sr-only">{said}</span>
    </span>
  );
}

function NoteItem({ n, canCheck, date }: { n: NoteRow; canCheck: boolean; date: (d: Date) => string }) {
  const href = `/knowledge/note?path=${encodeURIComponent(n.path)}`;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <Link href={href} className="flex min-h-11 min-w-0 flex-1 basis-60 flex-col justify-center hover:underline">
        <span className="block text-sm font-semibold break-words">
          {n.title}{n.folder && <span className="font-normal text-ink-2"> · {n.folder}</span>}
        </span>
        <span className="text-xs text-ink-2">
          {n.checking ? <StatusPill status="working" detail="checking" />
            : n.failed ? <StatusPill status="failed" detail={n.failed} />
            : n.lastCheck ? <>checked {date(n.lastCheck.checkedAt)} · <Tally c={n.lastCheck.counts} /></>
            : "not checked"}
        </span>
      </Link>
      {canCheck && !n.checking && (
        <ActionButton action={checkNote.bind(null, n.path)} pendingLabel="Starting…">{n.lastCheck ? "Check again" : "Check"}</ActionButton>
      )}
    </li>
  );
}

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const sp = await searchParams;
  const tab = (Array.isArray(sp.tab) ? sp.tab[0] : sp.tab) === "notes" ? "notes" : "sources";
  const s = await getSettings();
  const page = await getKnowledgePage({ notes: tab === "notes" });
  const short = new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, day: "numeric", month: "short" });
  // On the Notes tab a refresh re-reads the vault, so only a running check refreshes it.
  const working = tab === "notes"
    ? page.notes.some((n) => n.checking)
    : page.sources.some((x) => x.status === "queued" || x.status === "working");
  const vaultMissing = page.notConnected.includes("Obsidian vault");
  const canCheck = page.notConnected.length === 0;

  return (
    <>
      <AutoRefresh active={working} />
      <PageHeader title="Knowledge" action={<AddSource />} />
      {page.notConnected.length > 0 && (
        <p role="status" className="-mt-4 mb-6 text-sm text-ink-2">
          Not connected: {page.notConnected.join(", ")}. <Link href="/settings" className="font-semibold text-press underline">Settings</Link>
        </p>
      )}
      <div className="space-y-8">
        <Card title="Review" action={page.due > 0 ? <Link href="/knowledge/review" className="btn">Start review</Link> : undefined}>
          {page.due > 0
            ? <p className="font-serif text-3xl font-bold"><span className="tabular">{page.due}</span> {page.due === 1 ? "card" : "cards"} due</p>
            : <Empty>Nothing due</Empty>}
        </Card>

        <section className="border-t-2 border-ink pt-3">
          <nav className="seg mb-3" aria-label="Show">
            <Link href="/knowledge" aria-current={tab === "sources" ? "page" : undefined}>Sources</Link>
            <Link href="/knowledge?tab=notes" aria-current={tab === "notes" ? "page" : undefined}>Notes</Link>
          </nav>
          {tab === "sources" ? (
            page.sources.length
              ? <ul className="divide-hair">{page.sources.map((x) => <SourceItem key={x.id} s={x} />)}</ul>
              : <Empty>No sources yet</Empty>
          ) : vaultMissing ? (
            <Empty>Obsidian vault not connected</Empty>
          ) : page.notesError ? (
            <p role="alert" className="py-3 text-sm text-press">Couldn&apos;t read the vault: {page.notesError}</p>
          ) : page.notes.length ? (
            <ul className="divide-hair">{page.notes.map((n) => <NoteItem key={n.path} n={n} canCheck={canCheck} date={(d) => short.format(d)} />)}</ul>
          ) : (
            <Empty>No notes in {process.env.OBSIDIAN_KNOWLEDGE_FOLDER || "30 Knowledge"}</Empty>
          )}
        </section>
      </div>
    </>
  );
}
