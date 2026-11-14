import { checkBearer, unauthorized } from "@/lib/auth/token";
import { refreshNews } from "@/lib/modules/insights/news";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!checkBearer(req, "CRON_SECRET")) return unauthorized();
  const s = await getSettings();
  return Response.json(await refreshNews(todayIn(s.timezone), s.newsFeeds, s.newsTopics));
}
