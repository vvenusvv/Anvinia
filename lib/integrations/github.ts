// Writes Markdown files into the Obsidian vault repo (synced by the Obsidian Git plugin).
const API = "https://api.github.com";

function headers() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  return { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "anvinia" };
}

function target(path: string) {
  const repo = process.env.OBSIDIAN_REPO; // "owner/vault"
  if (!repo) throw new Error("OBSIDIAN_REPO is not set");
  const branch = process.env.OBSIDIAN_BRANCH || "main";
  return { repo, branch, url: `${API}/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}` };
}

export async function readFile(path: string): Promise<{ content: string; sha: string }> {
  const { branch, url } = target(path);
  const r = await fetch(`${url}?ref=${branch}`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${await r.text()}`);
  const j = await r.json();
  if (!j || Array.isArray(j) || j.type === "dir") throw new Error("Not a file");
  if (j.encoding !== "base64" || typeof j.content !== "string") throw new Error("Note is too large to read (over 1 MB)");
  return { content: Buffer.from(j.content, "base64").toString("utf8"), sha: j.sha };
}

/** Every .md file under `folder` (recursive), with its blob sha. */
export async function listMarkdown(folder: string): Promise<{ path: string; sha: string }[]> {
  const { repo, branch } = target(folder);
  const r = await fetch(`${API}/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${await r.text()}`);
  const prefix = folder.replace(/\/+$/, "") + "/";
  const tree: { path: string; type: string; sha: string }[] = (await r.json()).tree ?? [];
  return tree.filter((t) => t.type === "blob" && t.path.startsWith(prefix) && t.path.endsWith(".md")).map((t) => ({ path: t.path, sha: t.sha }));
}

/** Creates or updates a file. With `sha` it writes only if the file is still at that version ("conflict" otherwise). */
export async function upsertFile(path: string, content: string, message: string, sha?: string): Promise<"ok" | "conflict"> {
  const { branch, url } = target(path);
  let useSha = sha;
  if (sha === undefined) {
    const existing = await fetch(`${url}?ref=${branch}`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    useSha = existing.ok ? (await existing.json()).sha : undefined;
  }
  const r = await fetch(url, {
    method: "PUT",
    signal: AbortSignal.timeout(15_000),
    headers: headers(),
    body: JSON.stringify({ message, content: Buffer.from(content, "utf8").toString("base64"), branch, sha: useSha }),
  });
  if (sha !== undefined && (r.status === 409 || r.status === 422)) return "conflict";
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${await r.text()}`);
  return "ok";
}
