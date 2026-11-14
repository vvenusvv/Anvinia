"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Wallet, HeartPulse, Repeat, BookOpen, Newspaper, Settings } from "lucide-react";

export const MODULES = [
  { href: "/", label: "Home", icon: Home },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/habits", label: "Habits", icon: Repeat },
  { href: "/health", label: "Health", icon: HeartPulse },
  { href: "/insights", label: "Insights", icon: Newspaper },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      {/* Desktop sidebar */}
      <nav className="glass fixed top-4 bottom-4 left-4 z-20 hidden w-56 flex-col gap-1 p-3 lg:flex" aria-label="Modules">
        <div className="px-3 pt-2 pb-4 text-lg font-bold tracking-tight">Life OS</div>
        {MODULES.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}
            className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition ${active(href) ? "glass-strong bg-[var(--glass-strong)] shadow-sm" : "text-ink-2 hover:bg-[var(--glass)]"}`}>
            <Icon size={18} /> {label}
          </Link>
        ))}
      </nav>
      {/* Mobile tab bar */}
      <nav className="glass glass-pill pb-safe fixed right-3 bottom-3 left-3 z-20 flex justify-around px-1 pt-1.5 lg:hidden" aria-label="Modules">
        {MODULES.filter((m) => m.href !== "/settings").map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full py-1 text-[0.62rem] font-semibold ${active(href) ? "text-accent" : "text-ink-3"}`}>
            <Icon size={20} strokeWidth={active(href) ? 2.4 : 1.9} />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
