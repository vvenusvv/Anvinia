// Gmail API via OAuth refresh token (scope: gmail.readonly). See docs/SETUP.md.
export type UnreadMail = { count: number; top: { from: string; subject: string }[] };

async function accessToken(): Promise<string> {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;
  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN) throw new Error("Gmail is not configured");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      client_id: GMAIL_CLIENT_ID, client_secret: GMAIL_CLIENT_SECRET,
      refresh_token: GMAIL_REFRESH_TOKEN, grant_type: "refresh_token",
    }),
  });
  if (!r.ok) throw new Error(`Google OAuth ${r.status}`);
  return (await r.json()).access_token;
}

export function gmailConfigured() {
  return Boolean(process.env.GMAIL_REFRESH_TOKEN);
}

export async function getUnread(limit = 5): Promise<UnreadMail> {
  const token = await accessToken();
  const h = { Authorization: `Bearer ${token}` };
  const signal = AbortSignal.timeout(10_000);
  const base = "https://gmail.googleapis.com/gmail/v1/users/me";
  // Primary tab only (not Promotions/Social/Updates/Forums). Listing ids gives an exact count;
  // shortcut: capped at 500 unread, upgrade to paging if that's ever not enough.
  const list = await fetch(`${base}/messages?q=${encodeURIComponent("is:unread in:inbox category:primary")}&maxResults=500&fields=messages(id)`, { headers: h, signal }).then((r) => r.json());
  if (list.error) throw new Error(`Gmail ${list.error.code}: ${list.error.message}`);
  const ids: { id: string }[] = list.messages ?? [];
  const top = await Promise.all(
    ids.slice(0, limit).map(async (m) => {
      const msg = await fetch(`${base}/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, { headers: h, signal }).then((r) => r.json());
      const get = (n: string) => msg.payload?.headers?.find((x: { name: string }) => x.name === n)?.value ?? "";
      return { from: get("From").replace(/<.*>/, "").replace(/"/g, "").trim(), subject: get("Subject") || "(no subject)" };
    }),
  );
  return { count: ids.length, top };
}
