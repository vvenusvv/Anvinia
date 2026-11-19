import { Card, Empty } from "@/components/ui";
import { direction, fitLine, type Point } from "@/lib/modules/health/trend";

const W = 320, H = 140, L = 34, R = 8, T = 8, B = 20; // viewBox and plot padding

/** Small inline-SVG chart: dots (weigh-ins) or bars (weekly totals), a straight trend line and its direction. */
export function TrendChart({ title, value, points, kind, xLabels, unit }: {
  title: string; value?: string; points: Point[]; kind: "dots" | "bars"; xLabels: [string, string]; unit: "kg" | "min/week";
}) {
  const line = fitLine(points);
  if (!line) return <Card title={title}><Empty>Not enough data yet</Empty></Card>;
  const x0 = points[0].x, x1 = points[points.length - 1].x;
  const at = (x: number) => line.intercept + line.slope * x;
  const sentence = direction(at(x1) - at(x0), unit, x1 - x0);
  const ys = points.map((p) => p.y);
  const pad = kind === "bars" ? 0 : (Math.max(...ys) - Math.min(...ys)) * 0.1 || 1;
  const yMin = kind === "bars" ? 0 : Math.min(...ys) - pad, yMax = Math.max(...ys) + pad;
  const sx = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => T + (1 - (y - yMin) / (yMax - yMin || 1)) * (H - T - B);
  const barW = Math.max(1, ((7 / (x1 - x0 || 7)) * (W - L - R)) * 0.6);
  const fmt = (y: number) => (unit === "kg" ? y.toFixed(1) : String(Math.round(y)));
  const trend = `M${sx(x0)},${sy(at(x0))} L${sx(x1)},${sy(at(x1))}`;
  return (
    <Card title={title} action={value && <span className="tabular font-bold">{value}</span>}>
      <p className="muted mb-2 text-sm">{sentence}</p>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${title}: ${sentence}`} className="text-ink">
        {[yMin, yMax].map((y) => (
          <g key={y}>
            <line x1={L} x2={W - R} y1={sy(y)} y2={sy(y)} stroke="var(--hairline)" />
            <text x={L - 4} y={sy(y) + 3} textAnchor="end" fontSize="9" fill="var(--ink-3)">{fmt(y)}</text>
          </g>
        ))}
        {points.map((p) => kind === "dots"
          ? <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="2.5" fill="currentColor" />
          : <rect key={p.x} x={sx(p.x) - barW / 2} y={sy(p.y)} width={barW} height={sy(yMin) - sy(p.y)} fill="var(--ink-3)" />)}
        {/* ink under the yellow keeps the line visible on white paper */}
        <path d={trend} stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <path d={trend} stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" />
        <text x={L} y={H - 6} fontSize="9" fill="var(--ink-3)">{xLabels[0]}</text>
        <text x={W - R} y={H - 6} fontSize="9" textAnchor="end" fill="var(--ink-3)">{xLabels[1]}</text>
      </svg>
    </Card>
  );
}
