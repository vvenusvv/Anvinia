// Gemini Files API: resumable upload streamed from a source URL, and processing-state polling.
const BASE = "https://generativelanguage.googleapis.com";
const MAX_BUFFER = 300 * 1024 * 1024;

const key = () => process.env.GEMINI_API_KEY!;

export async function uploadFromUrl(url: string, mimeType: string): Promise<{ uri: string; name: string }> {
  const src = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
  if (!src.ok || !src.body) throw new Error(`Couldn't download the audio (${src.status})`);
  const len = Number(src.headers.get("content-length"));
  let body: BodyInit;
  let size: number;
  const streamed = Number.isFinite(len) && len > 0;
  if (streamed) {
    body = src.body;
    size = len;
  } else {
    // No length from the source: Gemini needs one up front, so buffer (capped).
    const reader = src.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BUFFER) {
        await reader.cancel().catch(() => {});
        throw new Error("Audio file is too large (over 300 MB)");
      }
      chunks.push(value);
    }
    body = new Blob(chunks as BlobPart[]);
    size = total;
  }
  const start = await fetch(`${BASE}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": key(),
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(size),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: "knowledge-source" } }),
    signal: AbortSignal.timeout(30_000),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) throw new Error(`Gemini upload start failed (${start.status})`);
  const init = {
    method: "POST",
    headers: {
      "Content-Length": String(size),
      "X-Goog-Upload-Offset": "0",
      "X-Goog-Upload-Command": "upload, finalize",
    },
    body,
    signal: AbortSignal.timeout(240_000),
    ...(streamed ? { duplex: "half" } : {}),
  } as RequestInit;
  const up = await fetch(uploadUrl, init);
  const j = await up.json().catch(() => null);
  if (!up.ok || !j?.file?.uri) throw new Error(`Gemini upload failed (${up.status}): ${j?.error?.message ?? up.statusText}`);
  return { uri: j.file.uri, name: j.file.name };
}

export async function fileState(name: string): Promise<"PROCESSING" | "ACTIVE" | "FAILED"> {
  const r = await fetch(`${BASE}/v1beta/${name}`, { headers: { "x-goog-api-key": key() }, signal: AbortSignal.timeout(15_000) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`Gemini file check failed (${r.status}): ${j?.error?.message ?? r.statusText}`);
  const s = j?.state;
  return s === "ACTIVE" || s === "FAILED" ? s : "PROCESSING";
}
