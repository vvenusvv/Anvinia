"use client";
import { useState, useTransition } from "react";
import { refreshNewsNow, sendBriefingNow, sendTrendsNow } from "@/app/actions";

export function SendNow() {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<string>) => start(async () => {
    try { setMsg(await fn()); } catch (e) { setMsg((e as Error).message); }
  });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={pending} onClick={() => run(sendBriefingNow)}>Send today&apos;s briefing now</button>
        <button className="btn btn-ghost" disabled={pending} onClick={() => run(refreshNewsNow)}>Refresh news</button>
        <button className="btn btn-ghost" disabled={pending} onClick={() => run(sendTrendsNow)}>Send this week&apos;s trends now</button>
      </div>
      {pending && <p className="muted text-xs">Working…</p>}
      {msg && <pre className="muted text-xs whitespace-pre-wrap">{msg}</pre>}
    </div>
  );
}
