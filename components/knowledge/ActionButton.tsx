"use client";
import { useState, useTransition, type ReactNode } from "react";

/** A button that runs a server action returning `{ error? }` and shows the error next to it. */
export function ActionButton({ action, children, className = "btn btn-ghost", pendingLabel }: {
  action: () => Promise<{ error?: string } | void>; children: ReactNode; className?: string; pendingLabel?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    setError(null);
    try {
      const r = await action();
      if (r && r.error) setError(r.error);
    } catch {
      setError("Something went wrong, try again");
    }
  });
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      {error && <span role="alert" className="text-xs text-press">{error}</span>}
      <button type="button" className={className} onClick={run} disabled={pending}>{pending && pendingLabel ? pendingLabel : children}</button>
    </span>
  );
}
