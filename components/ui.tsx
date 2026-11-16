import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ title, icon, action, children, className = "", href }: {
  title?: ReactNode; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string;
}) {
  return (
    <section className={`border-t-2 border-ink pt-3 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex min-h-11 items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            {icon && <span className="text-ink-2">{icon}</span>}
            {href ? <Link href={href} className="inline-flex min-h-11 items-center underline decoration-1 hover:decoration-2">{title}</Link> : title}
          </h2>
          {action}
        </header>
      )}
      <div className="relative">{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, tone, hint }: { label: string; value: ReactNode; tone?: "income" | "expense"; hint?: ReactNode }) {
  const color = tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : "";
  return (
    <div className="panel panel-2 px-4 py-3">
      <div className="label !mb-1">{label}</div>
      <div className={`tabular text-xl font-bold tracking-tight ${color}`}>{value}</div>
      {hint && <div className="muted mt-0.5 text-xs">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted py-3 text-center text-sm">{children}</p>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "accent" }) {
  const styles = {
    neutral: "bg-paper-2 text-ink-2",
    good: "bg-[var(--good)] text-paper",
    warn: "bg-[var(--warn)] text-paper",
    accent: "bg-[var(--signal)] text-[var(--signal-ink)]",
  }[tone];
  return <span className={`inline-flex items-center rounded-[2px] px-2 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}
