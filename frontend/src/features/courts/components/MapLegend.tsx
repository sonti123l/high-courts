import type { ReactNode } from "react";

function Swatch({ className, children }: { className: string; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2">
      <span className={`size-3 rounded-sm ${className}`} /> {children}
    </p>
  );
}

export function MapLegend() {
  return (
    <div className="pointer-events-none absolute bottom-4 left-0 space-y-1.5 rounded-xl border bg-background/90 p-3 text-xs shadow-sm backdrop-blur">
      <Swatch className="bg-zinc-400">Cause list, display board &amp; roster</Swatch>
      <Swatch className="bg-zinc-300">Display board &amp; roster only</Swatch>
      <Swatch className="bg-zinc-900">Selected High Court</Swatch>
    </div>
  );
}
