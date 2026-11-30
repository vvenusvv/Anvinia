// Pure parsing helpers for the Knowledge module: no DB, no fetch.

export type SourceKind = "youtube" | "podcast" | "audio" | "article";

const SPOTIFY_ERROR = "Spotify doesn't share audio — share from Apple Podcasts or YouTube";
const MAX_TEXT = 200_000;

function cleanParams(u: URL) {
  for (const k of [...u.searchParams.keys()]) {
    if (k.toLowerCase().startsWith("utm_") || k === "si") u.searchParams.delete(k);
  }
  u.hash = "";
}

function stripTrailingSlash(s: string): string {
  return s.replace(/\/+$/, "");
}

export function classifyUrl(
  url: string,
): { kind: SourceKind; normalised: string } | { error: string } {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return { error: "Not a link" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { error: "Not a link" };
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");

  if (host === "open.spotify.com" || host === "spotify.com") return { error: SPOTIFY_ERROR };

  let ytId: string | null = null;
  if (host === "youtu.be") {
    ytId = u.pathname.split("/")[1] || null;
  } else if (host === "youtube.com" || host === "music.youtube.com") {
    const m = u.pathname.match(/^\/(?:shorts|live)\/([^/?#]+)/);
    if (m) ytId = m[1];
    else if (u.pathname === "/watch") ytId = u.searchParams.get("v");
  }
  if (ytId) {
    return { kind: "youtube", normalised: `https://www.youtube.com/watch?v=${ytId}` };
  }

  cleanParams(u);
  const normalised = stripTrailingSlash(u.toString());
  let kind: SourceKind = "article";
  if (host === "podcasts.apple.com") kind = "podcast";
  else if (/\.(mp3|m4a|wav)$/i.test(u.pathname)) kind = "audio";
  return { kind, normalised };
}

export function appleIds(
  url: string,
): { showId: string; episodeId: string } | { error: string } {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return { error: "Not a link" };
  }
  const show = u.pathname.match(/\/id(\d+)(?:\/|$)/);
  if (!show) return { error: "Not an Apple Podcasts link" };
  const ep = u.searchParams.get("i");
  if (!ep || !/^\d+$/.test(ep)) return { error: "Share an episode, not the show" };
  return { showId: show[1], episodeId: ep };
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function collapseInline(s: string): string {
  return decodeEntities(s).replace(/\s+/g, " ").trim();
}

export function htmlToText(html: string): { title: string; text: string } {
  let title = "";
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (t) title = collapseInline(t[1].replace(/<[^>]+>/g, ""));
  if (!title) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      if (/property\s*=\s*["']og:title["']/i.test(tag)) {
        const c = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (c) {
          title = collapseInline(c[1] ?? c[2] ?? "");
          break;
        }
      }
    }
  }

  let s = html.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<head\b[\s\S]*?<\/head>/gi, " ");
  s = s.replace(/<title\b[\s\S]*?<\/title>/gi, " ");
  for (const tag of ["script", "style", "nav", "header", "footer", "aside"]) {
    s = s.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), " ");
  }
  s = s.replace(/\s+/g, " ");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(
    /<\/?(?:p|div|h[1-6]|li|ul|ol|tr|table|section|article|blockquote|pre|figure|main)\b[^>]*>/gi,
    "\n\n",
  );
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  const lines = s.split("\n").map((l) => l.replace(/[ \t ]+/g, " ").trim());
  let text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT);
  return { title, text };
}

// ---------- frontmatter ----------

const FM_EMPTY = /^(---[ \t]*\r?\n)(---[ \t]*(?:\r?\n|$))/;
const FM_FULL = /^(---[ \t]*\r?\n)([\s\S]*?)(\r?\n)(---[ \t]*(?:\r?\n|$))/;

// The empty block (`---` straight after `---`) must win over a later `---` in the body.
function matchFrontmatter(
  md: string,
): { whole: string; open: string; inner: string | undefined; innerEol: string; close: string } | null {
  const e = md.match(FM_EMPTY);
  if (e) return { whole: e[0], open: e[1], inner: undefined, innerEol: "", close: e[2] };
  const f = md.match(FM_FULL);
  if (f) return { whole: f[0], open: f[1], inner: f[2], innerEol: f[3], close: f[4] };
  return null;
}

function unquote(v: string): string {
  const t = v.trim();
  if (t.length >= 2 && ((t[0] === '"' && t.endsWith('"')) || (t[0] === "'" && t.endsWith("'")))) {
    return t.slice(1, -1);
  }
  return t;
}

function detectEol(s: string): "\n" | "\r\n" {
  const i = s.indexOf("\n");
  return i > 0 && s[i - 1] === "\r" ? "\r\n" : "\n";
}

const BOM = "\uFEFF";
/** Splits off a leading byte-order mark, which would stop the frontmatter matching at the start. */
const splitBom = (md: string): [string, string] => (md.startsWith(BOM) ? [BOM, md.slice(1)] : ["", md]);

export function readFrontmatter(input: string): {
  props: Record<string, string | string[]>;
  body: string;
  eol: "\n" | "\r\n";
} {
  const [, md] = splitBom(input);
  const eol = detectEol(md);
  const m = matchFrontmatter(md);
  if (!m) return { props: {}, body: md, eol };
  const props: Record<string, string | string[]> = {};
  let listKey: string | null = null;
  for (const line of (m.inner ?? "").split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.*)$/) ?? line.match(/^-\s+(.*)$/);
    if (item && listKey) {
      (props[listKey] as string[]).push(unquote(item[1]));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_-][\w .-]*?)\s*:\s*(.*)$/);
    if (!kv) {
      listKey = null;
      continue;
    }
    const [, key, raw] = kv;
    const val = raw.trim();
    if (val === "") {
      props[key] = [];
      listKey = key;
    } else if (val.startsWith("[") && val.endsWith("]")) {
      props[key] = val.slice(1, -1).split(",").map(unquote).filter(Boolean);
      listKey = null;
    } else {
      props[key] = unquote(val);
      listKey = null;
    }
  }
  return { props, body: md.slice(m.whole.length), eol };
}

export function noteSource(md: string): string | null {
  const { props, body } = readFrontmatter(md);
  const s = props.source;
  const first = Array.isArray(s) ? s[0] : s;
  if (first) return first;
  const link = body.match(/\]\((https?:\/\/[^)\s]+)/) ?? body.match(/(https?:\/\/[^\s<>)\]"']+)/);
  return link ? link[1] : null;
}

export function setCheckedProp(input: string, date: string): string {
  const [bom, md] = splitBom(input);
  const line = `checked: ${date}`;
  const m = matchFrontmatter(md);
  if (!m) {
    const eol = detectEol(md);
    return `${bom}---${eol}${line}${eol}---${eol}${md}`;
  }
  const { whole, open, inner, innerEol, close } = m;
  const eol = detectEol(whole);
  let out: string;
  if (inner === undefined) {
    out = open + line + eol + close;
  } else if (/^checked[ \t]*:.*$/m.test(inner)) {
    out = open + inner.replace(/^checked[ \t]*:.*$/m, line) + innerEol + close;
  } else {
    out = open + inner + innerEol + line + eol + close;
  }
  return bom + out + md.slice(whole.length);
}
