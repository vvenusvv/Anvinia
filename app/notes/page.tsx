import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Card, Empty, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { listNotes } from "@/lib/modules/notes/queries";
import { notePreview, noteTitle } from "@/lib/modules/notes/text";
import { createNote } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  const s = await getSettings();
  const notes = await listNotes(q);
  const now = Date.now();
  const day = (d: Date) => todayIn(s.timezone, d);
  const todayStr = day(new Date(now));
  const weekday = new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, weekday: "long" });
  const short = new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, day: "numeric", month: "short" });
  const when = (d: Date) => {
    const age = (Date.parse(`${todayStr}T12:00:00Z`) - Date.parse(`${day(d)}T12:00:00Z`)) / 86_400_000;
    return age === 0 ? "Today" : age > 0 && age < 7 ? weekday.format(d) : short.format(d);
  };

  return (
    <>
      <PageHeader title="Notes" action={
        <form action={createNote}><button className="btn"><Plus size={16} aria-hidden /> New</button></form>
      } />
      <div className="space-y-4">
        <form method="get" role="search" className="flex gap-2">
          <input name="q" type="search" defaultValue={q} placeholder="Search notes" aria-label="Search notes" className="field flex-1" />
          <button className="btn btn-ghost" aria-label="Search"><Search size={16} aria-hidden /></button>
        </form>
        <Card>
          {notes.length ? (
            <ul className="divide-hair">
              {notes.map((n) => (
                <li key={n.id}>
                  <Link href={`/notes/${n.id}`} className="flex min-h-11 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{n.pinned && <span aria-label="Pinned">📌 </span>}{noteTitle(n.body)}</span>
                      {notePreview(n.body) && <span className="block truncate text-xs text-ink-2">{notePreview(n.body)}</span>}
                    </span>
                    <span className="tabular text-xs text-ink-2">{when(n.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>{q ? "No notes match" : "No notes yet"}</Empty>}
        </Card>
      </div>
    </>
  );
}
