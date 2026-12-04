/** Placeholder benches and rows while the cause lists load. */
export function ListSkeleton() {
  return (
    <div className="divide-y" role="status" aria-label="Loading cause lists">
      {[6, 2].map((rows) => (
        <div key={rows} className="px-2 pb-3">
          <div className="flex items-center gap-3 px-2 py-3">
            <div className="size-4 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
            <div className="ml-auto h-5 w-14 animate-pulse rounded-full bg-muted" />
          </div>
          {Array.from({ length: rows }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <div className="size-7 animate-pulse rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${50 + ((i * 29) % 40)}%` }} />
                <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-6 w-14 animate-pulse rounded-lg bg-muted" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
