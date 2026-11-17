"use client";
import { useOptimistic, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toggleHabit } from "@/app/actions";

export function HabitCheck({ id, emoji, name, done, streak, compact = false }: {
  id: number; emoji: string; name: string; done: boolean; streak: number; compact?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [error, setError] = useState(false);
  const [, start] = useTransition();
  const shownStreak = Math.max(0, streak + (optimistic && !done ? 1 : 0) - (!optimistic && done ? 1 : 0));
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      onClick={() => start(async () => {
        setError(false);
        setOptimistic(!optimistic);
        try { await toggleHabit(id); } catch { setError(true); } // the optimistic tick reverts by itself
      })}
      className={`flex w-full items-center gap-3 text-left ${compact ? "py-1.5" : "py-2"}`}
    >
      <span className="check" data-on={optimistic} aria-hidden>{optimistic ? <Check size={22} strokeWidth={3} /> : emoji}</span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-semibold ${optimistic ? "muted line-through" : ""}`}>{name}</span>
        {error
          ? <span role="alert" className="text-xs text-[var(--bad)]">Not saved. Tap to try again</span>
          : <span className="muted text-xs">{shownStreak ? `${shownStreak}-day streak` : "No streak yet"}</span>}
      </span>
    </button>
  );
}
