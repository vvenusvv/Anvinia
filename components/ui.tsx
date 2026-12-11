import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/** A newspaper section: 2px ink rule, a numbered serif title, one action on the right. */
export function Card({ title, icon, action, children, className = "", href }: {
  title?: ReactNode; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string;
}) {
  return (
    <section className={`min-w-0 border-t-2 border-ink pt-2 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
          {title && (
            <h2 className="flex items-baseline gap-2 font-serif text-2xl leading-tight font-bold">
              <span className="sec-n font-normal text-press italic" aria-hidden />
              {icon && <span className="self-center text-ink-2">{icon}</span>}
              {href ? <Link href={href} className="inline-flex min-h-11 items-center decoration-1 hover:underline">{title}</Link> : title}
            </h2>
          )}
          {action}
        </header>
      )}
      <div className="relative min-w-0">{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 font-serif text-base text-ink-2 italic">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, tone, hint }: { label: string; value: ReactNode; tone?: "income" | "expense"; hint?: ReactNode }) {
  const color = tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : "";
  // Long figures (e.g. HK$12,345.67 in a half-width phone tile) shrink to fit; see .stat-value.
  const len = typeof value === "string" || typeof value === "number" ? String(value).length : undefined;
  return (
    <div className="stat border-t border-ink pt-2">
      <div className="text-xs font-bold">{label}</div>
      <div className={`stat-value tabular font-serif leading-tight font-bold ${color}`} style={len ? ({ "--len": len } as CSSProperties) : undefined}>{value}</div>
      {hint && <div className="muted mt-0.5 text-xs">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted py-3 text-center font-serif text-base italic">{children}</p>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "accent" }) {
  const styles = {
    neutral: "bg-paper-2 text-ink-2",
    good: "bg-[var(--good)] text-paper",
    warn: "bg-[var(--warn)] text-paper",
    accent: "bg-press text-paper",
  }[tone];
  return <span className={`inline-flex items-center rounded-[2px] px-2 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}
