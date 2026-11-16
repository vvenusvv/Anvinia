"use client";
// Shown instead of a blank page when a page fails to load on the server.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="panel mx-auto mt-10 max-w-lg space-y-3 p-6">
      <h1 className="text-xl font-bold">Something went wrong loading this page</h1>
      <p className="muted text-sm">Open <a className="underline" href="/api/health">/api/health</a> to see which part is failing.</p>
      {error.digest && <p className="muted text-xs">Error reference: {error.digest} (search for it in Vercel → Logs)</p>}
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
