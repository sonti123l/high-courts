/** A blank "page" with shimmering lines while the PDF loads. */
export function DocumentSkeleton() {
  return (
    <div className="absolute inset-0 overflow-hidden p-6" role="status" aria-label="Loading document">
      <div className="mx-auto h-full max-w-2xl rounded-lg bg-background p-8 shadow-sm">
        <div className="mx-auto mb-2 h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="mx-auto mb-8 h-3 w-1/2 animate-pulse rounded bg-muted" />
        {Array.from({ length: 14 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
          <div key={i} className="mb-4 flex gap-3">
            <div className="h-3 w-6 animate-pulse rounded bg-muted" />
            <div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
          </div>
        ))}
        <p className="mt-6 text-center text-muted-foreground text-xs">Fetching the cause list from eCourts…</p>
      </div>
    </div>
  );
}
