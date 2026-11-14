import { checkBearer, unauthorized } from "@/lib/auth/token";
import { runDailyBriefing } from "@/lib/briefing/run";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Force-send now (ignores the scheduled time). ?dry=1 returns the payload without sending.
export async function POST(req: Request) {
  if (!checkBearer(req, "CRON_SECRET")) return unauthorized();
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  return Response.json(await runDailyBriefing({ dry }));
}
export const GET = POST;
