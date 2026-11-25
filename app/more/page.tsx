import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { MODULES } from "@/components/modules";

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <ul className="border-t-2 border-ink">
        {MODULES.filter((m) => !m.tab).map(({ href, label, icon: Icon }) => (
          <li key={href} className="border-b border-hairline">
            <Link href={href} className="flex min-h-14 items-center gap-3 px-2 text-sm font-semibold -outline-offset-2 hover:bg-[var(--signal)] hover:text-[var(--signal-ink)]">
              <Icon size={20} /> <span className="flex-1">{label}</span> <ChevronRight size={18} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
