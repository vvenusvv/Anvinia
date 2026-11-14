import { checkBearer, unauthorized } from "@/lib/auth/token";
import { tick } from "@/lib/scheduler";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!checkBearer(req, "CRON_SECRET")) return unauthorized();
  return Response.json(await tick());
}
export const GET = POST; // Vercel Cron sends GET with the same bearer header
