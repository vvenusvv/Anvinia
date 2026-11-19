"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { setCardPaid } from "@/app/actions";

/** Tick a card statement as paid (or untick it). The row is crossed out while paid. */
export function CardPaidCheck({ id, statement, paid, title }: { id: number; statement: string; paid: boolean; title: string }) {
  const [on, setOn] = useState(paid);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const next = !on;
    setError(false);
    setOn(next);
    try { await setCardPaid({ cardId: id, statement, paid: next }); }
    catch { setOn(!next); setError(true); }
  });
  return (
    <span className="flex items-center gap-1" data-card-paid={on}>
      {error && <span role="alert" className="text-xs text-[var(--bad)]">Not saved, try again</span>}
      <button type="button" onClick={save} disabled={pending} aria-pressed={on}
        aria-label={on ? `Mark "${title}" as not paid` : `Mark "${title}" as paid`} className="-my-1 -mr-2 grid size-11 place-items-center">
        <span className="check check-sm" data-on={on}>{on && <Check size={16} strokeWidth={3} />}</span>
      </button>
    </span>
  );
}
