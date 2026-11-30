"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { reviewCardAction } from "@/app/actions";

type Item = { id: number; front: string; back: string; from: string | null };

/** One card at a time: tap to show the back, then Didn't or Knew it. */
export function ReviewCard({ cards }: { cards: Item[] }) {
  const [queue] = useState(cards);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  if (i >= queue.length) {
    return (
      <div className="border-t-2 border-ink py-10 text-center">
        <p className="font-serif text-3xl font-bold">Done · <span className="tabular">{queue.length}</span> reviewed</p>
        <Link href="/knowledge" className="btn btn-ghost mt-6">Back to Knowledge</Link>
      </div>
    );
  }

  const card = queue[i];
  const answer = (knew: boolean) => start(async () => {
    setError(false);
    try {
      await reviewCardAction(card.id, knew);
      setShown(false);
      setI((n) => n + 1);
    } catch {
      setError(true);
    }
  });

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-2 flex items-baseline justify-between gap-3 text-xs text-ink-2">
        <span className="min-w-0 truncate">{card.from}</span>
        <span className="tabular flex-none font-semibold" aria-label={`Card ${i + 1} of ${queue.length}`}>{i + 1} / {queue.length}</span>
      </div>
      {shown ? (
        <div className="min-h-64 border-t-2 border-b border-ink px-1 py-6">
          <p className="font-serif text-2xl leading-snug font-bold break-words">{card.front}</p>
          <p className="mt-5 border-t border-hairline pt-4 text-lg leading-relaxed break-words whitespace-pre-wrap" aria-live="polite">{card.back}</p>
        </div>
      ) : (
        <button type="button" onClick={() => setShown(true)} className="block min-h-64 w-full border-t-2 border-b border-ink px-1 py-6 text-left hover:bg-paper-2">
          <span className="block font-serif text-2xl leading-snug font-bold break-words">{card.front}</span>
          <span className="muted mt-8 block font-serif italic">Tap to show the answer</span>
        </button>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-press">Not saved, try again</p>}
      {shown && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost min-h-14 text-base" onClick={() => answer(false)} disabled={pending}>Didn&apos;t</button>
          <button type="button" className="btn min-h-14 text-base" onClick={() => answer(true)} disabled={pending}>Knew it</button>
        </div>
      )}
    </div>
  );
}
