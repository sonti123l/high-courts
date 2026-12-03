import { useRef, useState } from "react";
import india from "@svg-maps/india";

import { STATE_TO_COURT } from "@/helpers/constants/state-courts";
import type { Court } from "@/lib/api";

interface MapData {
  viewBox: string;
  locations: { id: string; name: string; path: string }[];
}

export const INDIA = india as unknown as MapData;
export const STATE_NAMES: Record<string, string> = Object.fromEntries(INDIA.locations.map((l) => [l.id, l.name]));

interface Props {
  courts: Court[];
  /** Court highlighted from outside (e.g. hovering the list). */
  activeCourtId: number | null;
  onHoverCourt: (id: number | null) => void;
  onSelectCourt: (id: number) => void;
}

/**
 * Clickable map of India. Each state is filled by the High Court that covers it;
 * hovering one lights up every state of that court (e.g. all of Gauhati's).
 */
export function IndiaMap({ courts, activeCourtId, onHoverCourt, onSelectCourt }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; state: string } | null>(null);
  const byId = new Map(courts.map((c) => [c.id, c]));

  const tipCourt = tip ? byId.get(STATE_TO_COURT[tip.state]) : undefined;

  return (
    <div ref={wrap} className="relative size-full" onMouseLeave={() => (setTip(null), onHoverCourt(null))}>
      <svg
        viewBox={INDIA.viewBox}
        className="size-full drop-shadow-sm"
        role="img"
        aria-label="Map of India — click a state to open its High Court"
      >
        {INDIA.locations.map((loc) => {
          const courtId = STATE_TO_COURT[loc.id];
          const court = courtId ? byId.get(courtId) : undefined;
          const active = courtId !== undefined && courtId === activeCourtId;
          return (
            <path
              key={loc.id}
              d={loc.path}
              tabIndex={court ? 0 : -1}
              role={court ? "link" : undefined}
              aria-label={court ? `${loc.name} — ${court.name}` : loc.name}
              onClick={() => court && onSelectCourt(court.id)}
              onKeyDown={(e) => court && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelectCourt(court.id))}
              onFocus={() => court && onHoverCourt(court.id)}
              onMouseMove={(e) => {
                const r = wrap.current?.getBoundingClientRect();
                if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, state: loc.id });
                if (court && activeCourtId !== court.id) onHoverCourt(court.id);
              }}
              className={
                "stroke-white stroke-[0.8] outline-none transition-colors duration-150 " +
                (!court
                  ? "fill-zinc-200"
                  : active
                    ? "cursor-pointer fill-zinc-900"
                    : court.hasCauseList
                      ? "cursor-pointer fill-zinc-400 hover:fill-zinc-900"
                      : "cursor-pointer fill-zinc-300 hover:fill-zinc-900")
              }
            />
          );
        })}
      </svg>

      {tip && (
        <div
          className="pointer-events-none absolute z-10 w-60 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-xl border bg-background/95 p-3 text-xs shadow-xl backdrop-blur"
          style={{ left: tip.x, top: tip.y }}
        >
          <p className="font-semibold text-foreground">{STATE_NAMES[tip.state]}</p>
          {tipCourt ? (
            <>
              <p className="mt-0.5 text-muted-foreground">{tipCourt.name}</p>
              <p className="mt-2 flex flex-wrap gap-1">
                {tipCourt.hasCauseList && <Chip>Cause list</Chip>}
                {tipCourt.displayBoard && <Chip>Display board</Chip>}
                {tipCourt.roster && <Chip>Roster</Chip>}
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">Click to open</p>
            </>
          ) : (
            <p className="mt-0.5 text-muted-foreground">No High Court data</p>
          )}
        </div>
      )}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-foreground">{children}</span>;
}
