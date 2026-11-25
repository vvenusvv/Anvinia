"use client";
import type { ReactNode } from "react";

/** A one-button form that asks for confirmation before running its server action. */
export function ConfirmButton({ action, message, className, children }: {
  action: () => Promise<void>; message: string; className?: string; children: ReactNode;
}) {
  return (
    <form action={action}>
      <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>{children}</button>
    </form>
  );
}
