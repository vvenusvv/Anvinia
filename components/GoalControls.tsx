"use client";
import { useState, useTransition } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { stepGoalAction, toggleGoal } from "@/app/actions";

function useSave() {
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<void>) => start(async () => {
    setError(false);
    try { await fn(); } catch { setError(true); }
  });
  return { error, pending, run };
}

const Err = () => <span role="alert" className="mr-1 text-xs text-[var(--bad)]">Not saved, try again</span>;

/** Tick button for a plain goal. */
export function GoalCheck({ id, title, done }: { id: number; title: string; done: boolean }) {
  const { error, pending, run } = useSave();
  return (
    <span className="flex items-center">
      {error && <Err />}
      <button type="button" role="checkbox" aria-checked={done} aria-label={title} disabled={pending} onClick={() => run(() => toggleGoal(id))}
        className="-my-1 -ml-2 grid size-11 place-items-center">
        <span className="check check-sm" data-on={done}>{done && <Check size={16} strokeWidth={3} />}</span>
      </button>
    </span>
  );
}

/** -1 / +1 buttons for a count goal. */
export function GoalStepper({ id, title, progress, target }: { id: number; title: string; progress: number; target: number }) {
  const { error, pending, run } = useSave();
  return (
    <span className="flex items-center gap-1">
      {error && <Err />}
      <button type="button" className="btn btn-ghost grid size-11 place-items-center p-0" aria-label={`Remove one from ${title}`}
        disabled={pending || progress <= 0} onClick={() => run(() => stepGoalAction(id, -1))}><Minus size={16} aria-hidden /></button>
      <button type="button" className="btn btn-ghost grid size-11 place-items-center p-0" aria-label={`Add one to ${title}`}
        disabled={pending || progress >= target} onClick={() => run(() => stepGoalAction(id, 1))}><Plus size={16} aria-hidden /></button>
    </span>
  );
}
