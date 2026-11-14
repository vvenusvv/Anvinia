import { Card, PageHeader, Empty } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { newsFor } from "@/lib/modules/insights/news";
import { SendNow } from "@/app/settings/SendNow";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const s = await getSettings();
  const news = await newsFor(todayIn(s.timezone));
  return (
    <>
      <PageHeader title="Insights" subtitle={`Topics: ${s.newsTopics.join(", ")}`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Today's news">
          {news.highlight && <p className="mb-4 leading-relaxed text-ink-2">{news.highlight}</p>}
          <ul className="divide-hair">
            {news.items.map((n) => (
              <li key={n.id} className="py-3">
                <a href={n.url} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{n.title}</a>
                <div className="muted text-xs">{n.source}</div>
                {n.summary && <p className="mt-1 text-sm text-ink-2">{n.summary}</p>}
              </li>
            ))}
          </ul>
          {!news.items.length && <Empty>No stories yet today.</Empty>}
        </Card>
        <Card title="Actions" className="h-fit">
          <SendNow />
          <p className="muted mt-3 text-xs">Newsletter and podcast downloads with a digest to-do list come in Phase 2. Edit feeds in Settings.</p>
        </Card>
      </div>
    </>
  );
}
