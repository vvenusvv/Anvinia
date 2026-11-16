"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { completeReminder } from "@/app/actions";

export function ReminderCheck({ id, title }: { id: number; title: string }) {
  const [done, setDone] = useState(false);
  const [, start] = useTransition();
  return (
    <button type="button" disabled={done} aria-label={`Mark "${title}" done`}
      onClick={() => start(async () => { setDone(true); await completeReminder(id); })}
      className="-my-1 -mr-2 grid size-11 place-items-center">
      <span className="check check-sm" data-on={done}>{done && <Check size={16} strokeWidth={3} />}</span>
    </button>
  );
}
