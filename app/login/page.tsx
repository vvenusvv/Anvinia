"use client";
import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, null);
  const codeStep = state?.step === "code";
  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="panel w-full max-w-sm space-y-4 p-6">
        <div>
          <h1 className="font-serif text-4xl font-bold tracking-tight">Anvinia</h1>
          {codeStep ? (
            <p className="muted text-sm">Enter the 6-digit code sent to {state?.email}.</p>
          ) : (
            <>
              <p className="mt-1 text-sm">Your personal dashboard: money, habits, health and the day&apos;s news in one place, with a briefing every morning.</p>
              <ol className="muted mt-3 list-decimal space-y-1 pl-5 text-sm">
                <li>Enter your email address.</li>
                <li>We email you a 6-digit code. There&apos;s no password.</li>
                <li>Type the code here to sign in. You stay signed in on this device.</li>
              </ol>
            </>
          )}
        </div>

        {!codeStep ? (
          <form action={action} className="space-y-3">
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={state?.email} className="field" required />
            <button className="btn w-full" disabled={pending}>{pending ? "Sending…" : "Send code"}</button>
          </form>
        ) : (
          <>
            <form action={action} className="space-y-3">
              <input type="hidden" name="email" value={state?.email ?? ""} />
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={12}
                placeholder="123456" className="field text-center text-2xl tracking-[0.4em]" autoFocus required />
              <button className="btn w-full" disabled={pending}>{pending ? "Checking…" : "Sign in"}</button>
            </form>
            <form action={action} className="flex items-center justify-between text-xs">
              <input type="hidden" name="email" value={state?.email ?? ""} />
              <button className="muted underline" disabled={pending}>Send a new code</button>
              <a href="/login" className="muted underline">Use a different email</a>
            </form>
          </>
        )}

        {state && !state.ok && <p className="text-expense text-sm">{state.message}</p>}
        {state?.ok && codeStep && <p className="muted text-xs">{state.message} You can also tap the link in the email if you&apos;re on the same browser.</p>}
        {!codeStep && <p className="muted border-t border-hairline pt-3 text-xs">This is a private app. Only the owner&apos;s email address can sign in. Can&apos;t find the email? Check your spam folder.</p>}
      </div>
    </div>
  );
}
