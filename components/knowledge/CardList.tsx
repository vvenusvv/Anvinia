import { ConfirmButton } from "@/components/ConfirmButton";
import { Empty } from "@/components/ui";
import { editCard, pauseCard, removeCard } from "@/app/actions";
import type { Card } from "@/lib/modules/knowledge/cards";

/** Flashcards with edit, pause and delete behind each one. */
export function CardList({ cards, dueLabel }: { cards: Card[]; dueLabel: (iso: string) => string }) {
  if (!cards.length) return <Empty>No cards</Empty>;
  return (
    <ul className="divide-hair">
      {cards.map((c) => (
        <li key={c.id}>
          <details>
            <summary className="flex min-h-11 items-start gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold break-words ${c.paused ? "text-ink-3" : ""}`}>{c.front}</span>
                <span className="block text-sm break-words text-ink-2">{c.back}</span>
              </span>
              <span className="tabular flex-none pt-0.5 text-xs text-ink-2">{c.paused ? "paused" : dueLabel(c.dueOn)}</span>
            </summary>
            <form action={editCard} className="space-y-3 pb-3">
              <input type="hidden" name="id" value={c.id} />
              <label className="block"><span className="label">Front</span><textarea name="front" defaultValue={c.front} rows={2} className="field" required /></label>
              <label className="block"><span className="label">Back</span><textarea name="back" defaultValue={c.back} rows={3} className="field" required /></label>
              <button className="btn">Save</button>
            </form>
            <div className="flex flex-wrap gap-2 pb-3">
              <form action={pauseCard.bind(null, c.id, !c.paused)}><button className="btn btn-ghost">{c.paused ? "Resume" : "Pause"}</button></form>
              <ConfirmButton action={removeCard.bind(null, c.id)} message="Delete this card?" className="btn btn-ghost">Delete</ConfirmButton>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
