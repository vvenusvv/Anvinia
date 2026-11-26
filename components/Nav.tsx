"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "./ThemeSwitch";
import { MODULES, isActive, isMoreActive, mobileTabs } from "./modules";

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  const front = path === "/";
  const active = (href: string) => (href === "/more" ? isMoreActive(path) : isActive(path, href));
  return (
    <>
      {/* Masthead: the full nameplate on the front page, a smaller one elsewhere. Section links sit under it from 1024px. */}
      <header className="mx-auto max-w-[77.5rem] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 lg:px-10">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-t border-ink pt-2 pb-2">
          <span aria-hidden />
          <div className="text-center">
            <Link href="/" className={`font-serif font-bold tracking-tight ${front ? "text-5xl sm:text-7xl lg:text-8xl" : "text-3xl sm:text-4xl"}`}>Anvinia</Link>
            {front && <p className="mt-1 hidden font-serif text-base text-ink-2 italic sm:block">The daily paper of one life: money, habits, body and mind</p>}
          </div>
          {/* Inside the masthead the switch stays small; Settings has it too, so phones skip it here. */}
          <div className="hidden justify-end lg:flex"><ThemeSwitch className="w-56" /></div>
        </div>
        <div className="rule-double" />
        <nav className="hidden flex-wrap justify-center border-b border-hairline text-sm font-semibold lg:flex" aria-label="Sections">
          {MODULES.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={`inline-flex min-h-11 items-center px-3 -outline-offset-2 ${active(href) ? "text-press shadow-[inset_0_-2px_0_var(--press)]" : "hover:text-press"}`}>
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {/* Phone tab bar: paper, under a double rule */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 flex border-t-[3px] border-double border-ink bg-paper lg:hidden" aria-label="Modules">
        {mobileTabs().map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] -outline-offset-2 ${active(href) ? "font-bold text-press" : "font-semibold"}`}>
            <Icon size={20} strokeWidth={1.8} />
            <span className="max-w-full truncate px-0.5">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
