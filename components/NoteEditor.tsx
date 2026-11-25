"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pin, PinOff } from "lucide-react";
import { deleteNote, saveNote, setNotePinned } from "@/app/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { parseNote, toggleLine } from "@/lib/modules/notes/text";

type Status = "idle" | "saving" | "saved" | "error";

export function NoteEditor({ id, body: initial, pinned: initialPinned }: { id: number; body: string; pinned: boolean }) {
  const [body, setBody] = useState(initial);
  const [editing, setEditing] = useState(initial.trim() === "");
  const [pinned, setPinned] = useState(initialPinned);
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initial);
  const dirty = useRef(false); // unsaved (or failed-to-save) changes
  const seq = useRef(0); // only the newest save may set the status
  const area = useRef<HTMLTextAreaElement>(null);

  const clearTimer = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => { if (editing) area.current?.focus(); }, [editing]);

  async function save(text: string) {
    clearTimer();
    const mine = ++seq.current;
    setStatus("saving");
    try {
      await saveNote(id, text);
      if (latest.current === text) dirty.current = false;
      if (mine === seq.current) setStatus("saved");
    } catch {
      dirty.current = true;
      if (mine === seq.current) setStatus("error");
    }
  }

  /** Saves anything unsaved, including after a failed save. */
  const flush = () => { if (dirty.current) void save(latest.current); };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const out = () => flushRef.current();
    const hidden = () => { if (document.visibilityState === "hidden") out(); };
    window.addEventListener("pagehide", out);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", out);
      document.removeEventListener("visibilitychange", hidden);
      clearTimer();
      if (dirty.current) void saveNote(id, latest.current).catch(() => {});
    };
  }, [id]);

  function change(text: string) {
    setBody(text);
    latest.current = text;
    dirty.current = true;
    clearTimer();
    setStatus("saving");
    timer.current = setTimeout(() => save(text), 600);
  }

  function tick(i: number) {
    const next = toggleLine(latest.current, i);
    if (next === latest.current) return;
    setBody(next);
    latest.current = next;
    dirty.current = true;
    save(next);
  }

  async function pin() {
    const next = !pinned;
    setPinned(next);
    try { await setNotePinned(id, next); } catch { setPinned(!next); setStatus("error"); }
  }

  const label = status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Not saved, try again" : "";

  return (
    <div className="flex min-h-[70dvh] flex-col">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href="/notes" className="btn btn-ghost" aria-label="Back to notes"><ArrowLeft size={16} aria-hidden /> Back</Link>
        <span aria-live="polite" className={`min-w-0 flex-1 text-xs ${status === "error" ? "text-[var(--bad)]" : "text-ink-2"}`}>{label}</span>
        <button type="button" className="btn btn-ghost" onClick={() => { if (editing) flush(); setEditing((e) => !e); }}>{editing ? "Done" : "Edit"}</button>
        <button type="button" className="btn btn-ghost" aria-pressed={pinned} onClick={pin}>
          {pinned ? <PinOff size={16} aria-hidden /> : <Pin size={16} aria-hidden />} {pinned ? "Unpin" : "Pin"}
        </button>
        <ConfirmButton action={deleteNote.bind(null, id)} message="Delete this note?" className="btn btn-ghost">Delete</ConfirmButton>
      </div>
      {editing ? (
        <textarea ref={area} value={body} aria-label="Note" onChange={(e) => change(e.target.value)}
          onBlur={flush}
          className="field min-h-[60dvh] w-full flex-1 resize-none text-base leading-relaxed" />
      ) : (
        <div className="flex-1">
          {parseNote(body).map((l, i) => l.check === null ? (
            <p key={i} onClick={() => setEditing(true)} className="min-h-6 cursor-text whitespace-pre-wrap break-words py-1 text-base leading-relaxed">{l.text}</p>
          ) : (
            <button key={i} type="button" role="checkbox" aria-checked={l.check} onClick={() => tick(i)}
              className="flex min-h-11 w-full items-center gap-3 text-left">
              <span className="check check-sm" data-on={l.check} aria-hidden>{l.check && "✓"}</span>
              <span className={`min-w-0 break-words text-base ${l.check ? "text-ink-3 line-through" : ""}`}>{l.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
