"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { setTaskDone } from "@/app/actions";

/** Checkbox for a task on the Projects page; the page refreshes after each save. */
export function TaskCheck({ id, title, done }: { id: number; title: string; done: boolean }) {
  const [on, setOn] = useState(done);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const toggle = () => start(async () => {
    const next = !on;
    setError(false);
    setOn(next);
    try { await setTaskDone(id, next); }
    catch { setOn(!next); setError(true); }
  });
  return (
    <span className="flex items-center">
      {error && <span role="alert" className="mr-1 text-xs text-[var(--bad)]">Not saved</span>}
      <button type="button" role="checkbox" aria-checked={on} aria-label={`${title}`} onClick={(e) => { e.preventDefault(); toggle(); }} disabled={pending}
        className="-my-1 -ml-2 grid size-11 place-items-center">
        <span className="check check-sm" data-on={on}>{on && <Check size={16} strokeWidth={3} />}</span>
      </button>
    </span>
  );
}
