import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarRange, FileStack, MonitorPlay } from "lucide-react";
import type { ReactNode } from "react";
import type { CourtWithStates } from "../useCourtFilter";

function Feature({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  return (
    <span title={on ? label : `${label}: not available`} className={on ? "" : "opacity-25"}>
      {children}
    </span>
  );
}

interface Props extends CourtWithStates {
  highlighted: boolean;
  onHover: (id: number | null) => void;
}

/** One court in the list: name, states, and icons for what it offers. */
export function CourtListItem({ court, states, highlighted, onHover }: Props) {
  return (
    <li>
      <Link
        to="/court/$id"
        params={{ id: String(court.id) }}
        onMouseEnter={() => onHover(court.id)}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(court.id)}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${highlighted ? "bg-zinc-900 text-white" : "hover:bg-muted"}`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-sm">{court.name}</p>
          <p className={`truncate text-xs ${highlighted ? "text-white/60" : "text-muted-foreground"}`}>
            {states.join(", ") || "All India"}
          </p>
        </div>
        <span className={`flex shrink-0 gap-1 ${highlighted ? "text-white/80" : "text-muted-foreground"}`}>
          <Feature on={court.hasCauseList} label="Cause list">
            <FileStack className="size-3.5" />
          </Feature>
          <Feature on={!!court.displayBoard} label="Display board">
            <MonitorPlay className="size-3.5" />
          </Feature>
          <Feature on={!!court.roster} label="Roster">
            <CalendarRange className="size-3.5" />
          </Feature>
        </span>
        <ArrowRight className="size-4 shrink-0 opacity-0 transition group-hover:opacity-100" />
      </Link>
    </li>
  );
}
