import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/briefing/run", () => ({ runDailyBriefing: vi.fn() }));
vi.mock("@/lib/modules/insights/news", () => ({ ensureTodayNews: vi.fn(async () => null) }));
vi.mock("@/lib/modules/insights/trends", () => ({ collectTrendItems: vi.fn(async () => ({ added: 0 })), runWeeklyTrends: vi.fn() }));
vi.mock("@/lib/integrations/gemini", () => ({ geminiConfigured: () => false }));
vi.mock("@/lib/integrations/discord", () => ({ sendDiscord: vi.fn() }));
vi.mock("@/lib/modules/knowledge/jobs", () => ({ hasOpenJob: vi.fn(async () => false), kickWorker: vi.fn() }));

process.env.DATABASE_URL = `pglite:${mkdtempSync(path.join(tmpdir(), "anvinia-tick-"))}`;
process.env.DISCORD_WEBHOOK_URL = "https://discord.test/webhook";

const { tick } = await import("@/lib/scheduler");
const { runDailyBriefing } = await import("@/lib/briefing/run");
const { hasOpenJob } = await import("@/lib/modules/knowledge/jobs");
const { sendDiscord } = await import("@/lib/integrations/discord");
const { getDb, schema } = await import("@/lib/db");
const run = vi.mocked(runDailyBriefing);
const send = vi.mocked(sendDiscord);
const at = (hhmm: string, day = "2026-11-20") => new Date(`${day}T${hhmm}:00Z`); // default settings: UTC, briefing 07:30

describe("tick: daily briefing", () => {
  beforeEach(() => run.mockReset());

  it("sends once a day when Discord works", async () => {
    run.mockResolvedValue({ dry: false, date: "2026-11-19", results: { discord: "sent" } });
    await tick(at("08:00", "2026-11-19"));
    await tick(at("08:15", "2026-11-19"));
    expect(run).toHaveBeenCalledTimes(1);
  }, 60_000);

  it("retries a failed Discord send on later ticks, 3 tries in all", async () => {
    run.mockResolvedValue({ dry: false, date: "2026-11-20", results: { discord: "Discord 503: busy" } });
    for (const t of ["07:30", "07:45", "08:00", "08:15", "08:30"]) await tick(at(t));
    expect(run).toHaveBeenCalledTimes(3);
  }, 60_000);

  it("retries on the next tick when the briefing throws", async () => {
    run.mockRejectedValueOnce(new Error("database down"))
      .mockResolvedValue({ dry: false, date: "2026-11-21", results: { discord: "sent" } });
    const first = await tick(at("08:00", "2026-11-21"));
    expect(first.briefing).toEqual({ error: "database down" });
    await tick(at("08:15", "2026-11-21"));
    await tick(at("08:30", "2026-11-21"));
    expect(run).toHaveBeenCalledTimes(2);
  }, 60_000);
});

describe("tick: habit reminders", () => {
  it("sends the reminder as a red embed matching the briefing", async () => {
    const db = await getDb();
    await db.insert(schema.habits).values({ name: "Colour check habit", emoji: "🧪", days: [0, 1, 2, 3, 4, 5, 6], reminderTime: "00:00" });
    run.mockResolvedValue({ dry: false, date: "2026-11-20", results: { discord: "sent" } });
    send.mockClear();
    await tick(new Date());
    const reminder = send.mock.calls.map((c) => c[0]).find((p) => p.embeds?.[0]?.description?.includes("Colour check habit"));
    expect(reminder?.embeds?.[0]?.color).toBe(0x9e2b25);
    expect(reminder?.embeds?.[0]?.description).toContain("⏰ Habit reminder: 🧪 **Colour check habit**");
  }, 60_000);
});

describe("tick: knowledge poke", () => {
  it("survives a failing job check and still returns the other log keys", async () => {
    vi.mocked(hasOpenJob).mockRejectedValueOnce(new Error("relation does not exist"));
    const log = await tick(at("03:00", "2026-11-22"));
    expect(log.knowledge).toEqual({ error: "relation does not exist" });
    expect(log.habitReminders).toBeDefined();
  }, 60_000);
});
