import type { Court } from "@highcourts/shared";
import { useMemo, useRef, useState } from "react";
import { MapTooltip } from "./MapTooltip";
import { courtByState, INDIA, STATE_NAMES } from "./map-data";

interface Props {
  courts: Court[];
  /** Court highlighted from outside (e.g. hovering the list). */
  activeCourtId: number | null;
  onHoverCourt: (id: number | null) => void;
  onSelectCourt: (id: number) => void;
}

function fillClass(court: Court | undefined, active: boolean) {
  if (!court) return "fill-zinc-200";
  if (active) return "cursor-pointer fill-zinc-900";
  return court.hasCauseList
    ? "cursor-pointer fill-zinc-400 hover:fill-zinc-900"
    : "cursor-pointer fill-zinc-300 hover:fill-zinc-900";
}

/**
 * Clickable map of India. Each state is filled by the High Court that covers it;
 * hovering one lights up every state of that court (e.g. all of Gauhati's).
 */
export function IndiaMap({ courts, activeCourtId, onHoverCourt, onSelectCourt }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; state: string } | null>(null);
  const byState = useMemo(() => courtByState(courts), [courts]);

  const leave = () => {
    setTip(null);
    onHoverCourt(null);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: mouse-only cleanup of the hover tooltip
    <div ref={wrap} className="relative size-full" onMouseLeave={leave}>
      <svg
        viewBox={INDIA.viewBox}
        className="size-full drop-shadow-sm"
        role="img"
        aria-label="Map of India — click a state to open its High Court"
      >
        {INDIA.locations.map((loc) => {
          const court = byState.get(loc.id);
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: an SVG path can't be an <a>; states with a court get role="link" and keyboard handling
            <path
              key={loc.id}
              d={loc.path}
              tabIndex={court ? 0 : -1}
              role={court ? "link" : undefined}
              aria-label={court ? `${loc.name} — ${court.name}` : loc.name}
              onClick={() => court && onSelectCourt(court.id)}
              onKeyDown={(e) => {
                if (court && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectCourt(court.id);
                }
              }}
              onFocus={() => court && onHoverCourt(court.id)}
              onMouseMove={(e) => {
                const r = wrap.current?.getBoundingClientRect();
                if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, state: loc.id });
                if (court && activeCourtId !== court.id) onHoverCourt(court.id);
              }}
              className={`stroke-[0.8] stroke-white outline-none transition-colors duration-150 ${fillClass(court, court?.id === activeCourtId)}`}
            />
          );
        })}
      </svg>
      {tip && <MapTooltip x={tip.x} y={tip.y} stateName={STATE_NAMES[tip.state]} court={byState.get(tip.state)} />}
    </div>
  );
}
