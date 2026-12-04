import type { Court } from "@highcourts/shared";
import type { ReactNode } from "react";

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-foreground">{children}</span>;
}

/** Floating card over the hovered state: its name, its High Court and what that court offers. */
export function MapTooltip({ x, y, stateName, court }: { x: number; y: number; stateName: string; court?: Court }) {
  return (
    <div
      className="pointer-events-none absolute z-10 w-60 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-xl border bg-background/95 p-3 text-xs shadow-xl backdrop-blur"
      style={{ left: x, top: y }}
    >
      <p className="font-semibold text-foreground">{stateName}</p>
      {court ? (
        <>
          <p className="mt-0.5 text-muted-foreground">{court.name}</p>
          <p className="mt-2 flex flex-wrap gap-1">
            {court.hasCauseList && <Chip>Cause list</Chip>}
            {court.displayBoard && <Chip>Display board</Chip>}
            {court.roster && <Chip>Roster</Chip>}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">Click to open</p>
        </>
      ) : (
        <p className="mt-0.5 text-muted-foreground">No High Court data</p>
      )}
    </div>
  );
}
