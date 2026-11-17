"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { completeReminder, reopenReminder } from "@/app/actions";

/** Tick a reminder done; the row then offers Undo until the page is next loaded. */
export function ReminderCheck({ id, title }: { id: number; title: string }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const save = (next: boolean) => start(async () => {
    setError(false);
    setDone(next);
    try { await (next ? completeReminder(id) : reopenReminder(id)); }
    catch { setDone(!next); setError(true); }
  });
  return (
    <span className="flex items-center gap-1">
      {error && <span role="alert" className="text-xs text-[var(--bad)]">Not saved, try again</span>}
      {done ? (
        <button type="button" onClick={() => save(false)} disabled={pending} className="btn btn-ghost btn-sm" aria-label={`Undo "${title}" done`}>Undo</button>
      ) : (
        <button type="button" aria-label={`Mark "${title}" done`} onClick={() => save(true)} disabled={pending}
          className="-my-1 -mr-2 grid size-11 place-items-center">
          <span className="check check-sm" data-on={done}>{done && <Check size={16} strokeWidth={3} />}</span>
        </button>
      )}
    </span>
  );
}
