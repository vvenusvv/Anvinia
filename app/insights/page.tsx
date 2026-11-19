import { Card, PageHeader, Empty } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { newsFor } from "@/lib/modules/insights/news";
import { latestTrendDigest } from "@/lib/modules/insights/trends";
import type { TrendDigest } from "@/lib/modules/insights/trends-logic";
import { SendNow } from "@/app/settings/SendNow";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const s = await getSettings();
  const [news, latest] = await Promise.all([newsFor(todayIn(s.timezone)), latestTrendDigest()]);
  const trends = latest?.digest as TrendDigest | undefined;
  return (
    <>
      <PageHeader title="Insights" />
      <div className="grid gap-4 lg:grid-cols-3">
        {latest && trends && (
          <Card className="lg:col-span-3" title={`Weekly trends · ${latest.week}`}>
            <ol className="divide-hair">
              {trends.trends.map((t, i) => (
                <li key={i} className="py-3">
                  <div className="font-semibold">{i + 1}. {t.title}</div>
                  <p className="mt-1 text-sm text-ink-2">{t.why}</p>
                  <div className="muted mt-1 text-xs">
                    {t.links.map((l, j) => <span key={l.url}>{j ? " · " : ""}<a href={l.url} target="_blank" rel="noreferrer" className="hover:underline">{l.title}</a> ({l.source})</span>)}
                  </div>
                </li>
              ))}
            </ol>
            {!trends.trends.length && <Empty>A quiet week: no trend showed up across several sources.</Empty>}
            {trends.tools.length > 0 && (
              <p className="mt-3 text-sm"><span className="font-semibold">New tools worth a look: </span>
                {trends.tools.map((l, j) => <span key={l.url}>{j ? " · " : ""}<a href={l.url} target="_blank" rel="noreferrer" className="hover:underline">{l.title}</a></span>)}
              </p>
            )}
          </Card>
        )}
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
        </Card>
      </div>
    </>
  );
}
