// Writes Markdown files into the Obsidian vault repo (synced by the Obsidian Git plugin).
const API = "https://api.github.com";

function headers() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  return { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "life-os" };
}

export async function upsertFile(path: string, content: string, message: string) {
  const repo = process.env.OBSIDIAN_REPO; // "owner/vault"
  if (!repo) throw new Error("OBSIDIAN_REPO is not set");
  const branch = process.env.OBSIDIAN_BRANCH || "main";
  const url = `${API}/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  const existing = await fetch(`${url}?ref=${branch}`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const sha = existing.ok ? (await existing.json()).sha : undefined;
  const r = await fetch(url, {
    method: "PUT",
    signal: AbortSignal.timeout(15_000),
    headers: headers(),
    body: JSON.stringify({ message, content: Buffer.from(content, "utf8").toString("base64"), branch, sha }),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${await r.text()}`);
}
