"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refreshes the page every 10 s while something on it is still working. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}
