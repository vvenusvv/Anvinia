"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "./ThemeSwitch";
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

const on = "bg-[var(--shell-on)] text-[var(--shell-on-ink)] outline-[var(--shell-on-ink)]";

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      {/* Desktop rail */}
      <nav className="fixed inset-y-0 left-0 z-20 hidden w-52 flex-col border-r border-hairline bg-[var(--shell)] text-[var(--shell-ink)] lg:flex" aria-label="Modules">
        <div className="px-5 pt-6 pb-5 text-xl font-extrabold tracking-tight">Anvinia</div>
        {MODULES.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 px-5 text-sm font-semibold -outline-offset-2 ${active(href) ? on : "outline-[var(--shell-ink)] hover:bg-[color-mix(in_oklab,var(--shell-ink)_12%,transparent)]"}`}>
            <Icon size={18} /> {label}
          </Link>
        ))}
        {/* Inside the shell the switch borrows the nav's own ink pair, so the picked mode looks like the current nav item. */}
        <div className="mt-auto p-5 [--ink:var(--shell-on)] [--paper:var(--shell-on-ink)]">
          <ThemeSwitch className="flex w-full" />
        </div>
      </nav>
      {/* Mobile tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 flex border-t border-[var(--shell-ink)] bg-[var(--shell)] text-[var(--shell-ink)] lg:hidden" aria-label="Modules">
        {MODULES.filter((m) => m.href !== "/settings").map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold -outline-offset-2 ${active(href) ? on : "outline-[var(--shell-ink)]"}`}>
            <Icon size={20} />
            <span className="max-w-full truncate px-0.5">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
