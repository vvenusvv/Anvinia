import { checkBearer, unauthorized } from "@/lib/auth/token";
import { kickWorker, runOne } from "@/lib/modules/knowledge/jobs";
import { STEPS } from "@/lib/modules/knowledge/steps";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!checkBearer(req, "CRON_SECRET")) return unauthorized();
  const r = await runOne(STEPS);
  if (r.more) kickWorker();
  return Response.json(r);
}
