"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { addKnowledgeSource } from "@/app/actions";

type Mode = "link" | "text" | "file";
const MAX_FILE = 4 * 1024 * 1024;

/** "+ Add" in the page header: a link, pasted text or an uploaded file. */
export function AddSource() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("link");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const f = fd.get("file");
    if (f instanceof File && f.size > MAX_FILE) { setError("File is over 4 MB — paste the text instead"); return; }
    setError(null);
    start(async () => {
      try {
        const r = await addKnowledgeSource(fd);
        if (r.error) { setError(r.error); return; }
        form.current?.reset();
        setOpen(false);
        router.push("/knowledge");
      } catch {
        setError("Couldn't add it, try again");
      }
    });
  };

  const tab = (m: Mode, label: string) => (
    <button type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(null); }}>{label}</button>
  );

  return (
    <>
      <button type="button" className={open ? "btn btn-ghost" : "btn"} aria-expanded={open} aria-controls="add-source" onClick={() => setOpen((o) => !o)}>
        {open ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />} {open ? "Close" : "Add"}
      </button>
      {open && (
        <div id="add-source" className="basis-full border-t border-ink pt-3">
          <div className="seg mb-3" role="group" aria-label="What to add">
            {tab("link", "Link")}{tab("text", "Paste text")}{tab("file", "Upload file")}
          </div>
          <form ref={form} onSubmit={submit} className="space-y-3">
            {mode === "link" && (
              <label className="block">
                <span className="label">Link</span>
                <input name="url" type="url" inputMode="url" required placeholder="YouTube, podcast or article link" className="field" autoFocus />
              </label>
            )}
            {mode === "text" && (
              <>
                <label className="block"><span className="label">Title (optional)</span><input name="title" className="field" /></label>
                <label className="block"><span className="label">Text</span><textarea name="text" required rows={8} className="field" /></label>
              </>
            )}
            {mode === "file" && (
              <label className="block">
                <span className="label">PDF, .txt or .md, up to 4 MB</span>
                <input name="file" type="file" required accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                  className="field file:mr-3 file:min-h-9 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:text-sm file:font-semibold file:text-ink" />
              </label>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn" disabled={pending}>{pending ? "Adding…" : "Add source"}</button>
              {error && <p role="alert" className="text-sm text-press">{error}</p>}
            </div>
          </form>
        </div>
      )}
    </>
  );
}
