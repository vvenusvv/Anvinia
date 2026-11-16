// Shown instantly while a page loads, so taps on the navigation feel responsive.
export default function Loading() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 bg-paper-2" />
      {[40, 72, 40].map((h, i) => <div key={i} className="border-t-2 border-ink bg-paper-2" style={{ height: `${h * 4}px` }} />)}
    </div>
  );
}
