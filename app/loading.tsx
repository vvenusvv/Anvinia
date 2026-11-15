// Shown instantly while a page loads, so taps on the navigation feel responsive.
const BLOCKS = ["md:col-span-4", "md:col-span-2", "md:col-span-4", "md:col-span-2", "md:col-span-6"];

export default function Loading() {
  return (
    <div className="grid gap-4 md:grid-cols-6" aria-busy="true" aria-label="Loading">
      {BLOCKS.map((span, i) => <div key={i} className={`glass h-36 animate-pulse ${span}`} />)}
    </div>
  );
}
