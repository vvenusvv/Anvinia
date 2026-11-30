// Pure: how a source becomes a vault note and where it is filed.

export type RenderableSource = {
  url: string | null;
  kind: string;
  title: string;
  summary: string | null;
  keyPoints: string[] | null;
  transcript: string | null;
  /** YYYY-MM-DD the source was added. */
  added: string;
};

const UNSAFE = /[\/\\:*?"<>|#^\[\]]/g;

/** `90 Anvinia/Knowledge/<added> <title>.md` with file-name-unsafe characters removed and the title capped at 80. */
export function sourcePath(title: string, added: string): string {
  const clean = title.replace(UNSAFE, "").replace(/\s+/g, " ").trim().slice(0, 80).trim() || "Untitled";
  return `90 Anvinia/Knowledge/${added} ${clean}.md`;
}

const yamlString = (s: string) => JSON.stringify(s);

export function renderSourceMd(s: RenderableSource): string {
  const points = (s.keyPoints ?? []).map((p, i) => `${i + 1}. ${p}`).join("\n");
  return [
    "---",
    `source: ${yamlString(s.url ?? "pasted text")}`,
    `kind: ${s.kind}`,
    `added: ${s.added}`,
    "---",
    "",
    `# ${s.title}`,
    "",
    "## Summary",
    "",
    s.summary ?? "",
    "",
    "## Key points",
    "",
    points,
    "",
    "## Transcript",
    "",
    s.transcript ?? "",
    "",
  ].join("\n");
}
