import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ title, icon, action, children, className = "", href }: {
  title?: ReactNode; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; href?: string;
}) {
  return (
    <section className={`glass p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[0.95rem] font-semibold tracking-tight">
            {icon && <span className="text-ink-2">{icon}</span>}
            {href ? <Link href={href} className="hover:underline">{title}</Link> : title}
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
    <div className="glass glass-strong px-4 py-3">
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
    neutral: "bg-[var(--glass-strong)] text-ink-2",
    good: "bg-[color-mix(in_oklab,var(--good)_18%,transparent)] text-[var(--good)]",
    warn: "bg-[color-mix(in_oklab,var(--warn)_18%,transparent)] text-[var(--warn)]",
    accent: "bg-[color-mix(in_oklab,var(--accent)_18%,transparent)] text-accent",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${styles}`}>{children}</span>;
}
