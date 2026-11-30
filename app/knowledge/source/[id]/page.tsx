import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, Empty, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ActionButton } from "@/components/knowledge/ActionButton";
import { AutoRefresh } from "@/components/knowledge/AutoRefresh";
import { CardList } from "@/components/knowledge/CardList";
import { StatusPill } from "@/components/knowledge/StatusPill";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { getSourcePage } from "@/lib/modules/knowledge/queries";
import { deleteSource, retrySource } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function SourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  const data = await getSourcePage(n);
  if (!data) notFound();
  const { source: s, row, cards } = data;
  const st = await getSettings();
  const today = todayIn(st.timezone);
  const short = new Intl.DateTimeFormat(st.locale, { timeZone: st.timezone, day: "numeric", month: "short", year: "numeric" });
  const day = new Intl.DateTimeFormat(st.locale, { timeZone: "UTC", day: "numeric", month: "short" });
  const dueLabel = (iso: string) => (iso <= today ? "due" : `due ${day.format(new Date(`${iso}T00:00:00Z`))}`);
  const working = s.status === "queued" || s.status === "working";

  return (
    <>
      <AutoRefresh active={working} />
      <Link href="/knowledge" className="btn btn-ghost mb-4"><ArrowLeft size={16} aria-hidden /> Knowledge</Link>
      <PageHeader title={row.title} />
      <div className="-mt-4 mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-2">
        <StatusPill status={s.status} detail={s.status === "failed" ? null : row.progress} />
        <span className="tabular">Added {short.format(s.createdAt)}</span>
        {s.url && (
          <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-0 items-center gap-1 font-semibold break-all text-ink hover:underline">
            Open the source <ExternalLink size={14} aria-hidden />
          </a>
        )}
      </div>

      {s.status === "failed" && (
        <div role="alert" className="mb-6 border-t border-press pt-2 text-sm">
          <p className="text-press">{s.error ?? "Something went wrong"}</p>
          {row.needsUpload && <p className="mt-1 font-semibold">Upload the file again</p>}
        </div>
      )}
      {s.status === "ready" && s.error && <p role="status" className="mb-6 text-sm text-ink-2">{s.error}</p>}

      <div className="space-y-8">
        <Card title="Summary">
          {s.summary ? <p className="max-w-[70ch] text-base leading-relaxed whitespace-pre-wrap">{s.summary}</p> : <Empty>{working ? "Not ready yet" : "No summary"}</Empty>}
        </Card>

        {(s.keyPoints?.length ?? 0) > 0 && (
          <Card title="Key points">
            <ol className="max-w-[70ch] list-decimal space-y-2 pl-6 text-base leading-relaxed marker:font-serif marker:font-bold marker:text-press">
              {s.keyPoints!.map((p, i) => <li key={i} className="break-words">{p}</li>)}
            </ol>
          </Card>
        )}

        <Card title="Cards" action={cards.length ? <span className="tabular text-xs text-ink-2">{cards.length}</span> : undefined}>
          <CardList cards={cards} dueLabel={dueLabel} />
        </Card>

        {s.transcript && (
          <details className="border-t-2 border-ink">
            <summary className="flex min-h-11 items-center text-base font-bold">
              Transcript <span className="tabular ml-2 text-xs font-normal text-ink-2">{Math.round(s.transcript.length / 1000)}k characters</span>
            </summary>
            <p className="max-w-[70ch] pb-4 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink-2">{s.transcript}</p>
          </details>
        )}

        {s.obsidianPath && <p className="text-xs break-words text-ink-2">In the vault: {s.obsidianPath}</p>}

        <div className="flex flex-wrap gap-2 border-t border-hairline pt-4">
          {s.status === "failed" && !row.needsUpload && (
            <ActionButton action={retrySource.bind(null, s.id)} className="btn" pendingLabel="Retrying…">Retry</ActionButton>
          )}
          <ConfirmButton action={deleteSource.bind(null, s.id)} message="Delete this source and its cards?" className="btn btn-ghost">Delete</ConfirmButton>
        </div>
      </div>
    </>
  );
}
