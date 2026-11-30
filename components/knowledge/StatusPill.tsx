import { AlertTriangle, Check, Clock, LoaderCircle } from "lucide-react";

/** A source or check status as a word with a mark, so it reads without colour. */
export function StatusPill({ status, detail }: { status: string; detail?: string | null }) {
  const mark = {
    ready: <Check size={14} strokeWidth={3} aria-hidden />,
    done: <Check size={14} strokeWidth={3} aria-hidden />,
    working: <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden />,
    queued: <Clock size={14} aria-hidden />,
    failed: <AlertTriangle size={14} aria-hidden />,
  }[status] ?? null;
  const word = status === "queued" ? "waiting" : status === "done" ? "checked" : status;
  const tone = status === "failed" ? "text-press" : status === "ready" || status === "done" ? "text-ink" : "text-ink-2";
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 text-xs ${tone}`}>
      <span className="flex-none">{mark}</span>
      <span className="font-semibold">{word}</span>
      {detail && detail !== word && <span className="min-w-0 break-words text-ink-2">· {detail}</span>}
    </span>
  );
}
