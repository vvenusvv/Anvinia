"use client";
import { useActionState } from "react";
import { sendMagicLink } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(sendMagicLink, null);
  return (
    <div className="grid min-h-[70vh] place-items-center">
      <form action={action} className="glass w-full max-w-sm space-y-4 p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Life OS</h1>
          <p className="muted text-sm">Sign in with a magic link.</p>
        </div>
        <input name="email" type="email" autoComplete="email" placeholder="you@example.com" className="field" required />
        <button className="btn w-full" disabled={pending}>{pending ? "Sending…" : "Send sign-in link"}</button>
        {state && <p className={`text-sm ${state.ok ? "text-income" : "text-expense"}`}>{state.message}</p>}
      </form>
    </div>
  );
}
