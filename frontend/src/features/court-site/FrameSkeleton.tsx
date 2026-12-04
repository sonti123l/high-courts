export function FrameSkeleton() {
  return (
    <div
      className="pointer-events-none absolute inset-0 space-y-3 bg-white p-6"
      role="status"
      aria-label="Loading page"
    >
      <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
      {Array.from({ length: 8 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
        <div key={i} className="h-4 animate-pulse rounded bg-muted" style={{ width: `${60 + ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}
