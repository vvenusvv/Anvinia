import { Rss, FolderKanban, StickyNote, Trophy, Wallet, Repeat, HeartPulse, Newspaper, BookOpen, Settings, Ellipsis } from "lucide-react";

// Desktop rail order. `tab` marks the modules that get their own tab on the phone; the rest live under More.
export const MODULES = [
  { href: "/", label: "Front page", icon: Newspaper, tab: true },
  { href: "/projects", label: "Projects", icon: FolderKanban, tab: true },
  { href: "/notes", label: "Notes", icon: StickyNote, tab: true },
  { href: "/goals", label: "Achievements", icon: Trophy, tab: false },
  { href: "/finance", label: "Finance", icon: Wallet, tab: true },
  { href: "/habits", label: "Habits", icon: Repeat, tab: true },
  { href: "/health", label: "Health", icon: HeartPulse, tab: false },
  { href: "/insights", label: "Insights", icon: Rss, tab: false },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen, tab: false },
  { href: "/settings", label: "Settings", icon: Settings, tab: false },
];

export const MORE_HREFS = MODULES.filter((m) => !m.tab).map((m) => m.href);

export function mobileTabs() {
  return [...MODULES.filter((m) => m.tab), { href: "/more", label: "More", icon: Ellipsis }].map(({ href, label, icon }) => ({ href, label, icon }));
}

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

/** On the phone, More is lit on its own page and on every module it lists. */
export function isMoreActive(path: string) {
  return path === "/more" || MORE_HREFS.some((h) => isActive(path, h));
}
