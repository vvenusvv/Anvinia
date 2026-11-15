export type DiscordEmbed = {
  title?: string; description?: string; url?: string; color?: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string }; timestamp?: string;
};

export type DiscordPayload = { content?: string; embeds?: DiscordEmbed[]; username?: string };

export async function sendDiscord(payload: DiscordPayload, webhook = process.env.DISCORD_WEBHOOK_URL) {
  if (!webhook) throw new Error("DISCORD_WEBHOOK_URL is not set");
  const r = await fetch(webhook, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Life OS", ...payload }),
  });
  if (!r.ok) throw new Error(`Discord ${r.status}: ${await r.text()}`);
}
