/** Pure helpers for plain-text notes with `[ ]` / `[x]` checklist lines. */

const CHECK = /^\s*\[( |x|X)\]\s?/;
const lines = (body: string) => body.split(/\r?\n/);
const nonEmpty = (body: string) => lines(body).map((l) => l.trim()).filter(Boolean);

export function noteTitle(body: string): string {
  return nonEmpty(body)[0]?.slice(0, 80) ?? "New note";
}

export function notePreview(body: string): string {
  return (nonEmpty(body)[1] ?? "").replace(CHECK, "").slice(0, 100);
}

export type NoteLine = { text: string; check: null | boolean };

export function parseNote(body: string): NoteLine[] {
  return lines(body).map((l) => {
    const m = CHECK.exec(l);
    return m ? { text: l.slice(m[0].length), check: m[1] !== " " } : { text: l, check: null };
  });
}

/** Flips `[ ]` / `[x]` on one line, keeping indent, other lines and line endings. */
export function toggleLine(body: string, index: number): string {
  const parts = body.split(/(\r?\n)/); // even indexes are lines, odd are separators
  const i = index * 2;
  const line = parts[i];
  if (index < 0 || line === undefined) return body;
  const m = /^(\s*\[)( |x|X)(\])/.exec(line);
  if (!m) return body;
  parts[i] = m[1] + (m[2] === " " ? "x" : " ") + m[3] + line.slice(m[0].length);
  return parts.join("");
}

export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}
