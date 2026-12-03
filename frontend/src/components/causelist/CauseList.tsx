import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, CalendarRange, FileStack, MonitorPlay, Scale, Search } from "lucide-react";

import { IndiaMap, STATE_NAMES } from "@/components/map/IndiaMap";
import { statesOfCourt } from "@/helpers/constants/state-courts";
import type { Court } from "@/lib/api";

/**
 * Home page: a map of India on the left, the list of High Courts on the right.
 * Click a state (or a court in the list) to open that High Court.
 */
export default function CauseList({ courts }: { courts: Court[] }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [hovered, setHovered] = useState<number | null>(null);

  const open = (id: number) => navigate({ to: "/court/$id", params: { id: String(id) } });

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const withStates = courts
      .map((c) => ({ court: c, states: statesOfCourt(c.id, STATE_NAMES) }))
      .sort((a, b) => a.court.name.localeCompare(b.court.name));
    if (!q) return withStates;
    return withStates.filter(
      ({ court, states }) =>
        court.name.toLowerCase().includes(q) ||
        states.some((s) => s.toLowerCase().includes(q)) ||
        court.benches.some((b) => b.label.toLowerCase().includes(q))
    );
  }, [courts, query]);

  const stats = {
    causeLists: courts.filter((c) => c.hasCauseList).length,
    displayBoards: courts.filter((c) => c.displayBoard).length,
    rosters: courts.filter((c) => c.roster).length,
  };

  return (
    <main className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      {/* Map */}
      <section className="relative flex min-h-0 flex-1 flex-col p-4 sm:p-6">
        <header className="flex shrink-0 items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-zinc-900 text-white shadow">
            <Scale className="size-5" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">High Courts of India</h1>
            <p className="text-sm text-muted-foreground">Click a state to open its High Court’s cause lists, display board and roster.</p>
          </div>
        </header>

        <div className="relative min-h-[320px] flex-1 py-4">
          <IndiaMap courts={courts} activeCourtId={hovered} onHoverCourt={setHovered} onSelectCourt={open} />

          <div className="pointer-events-none absolute bottom-4 left-0 space-y-1.5 rounded-xl border bg-background/90 p-3 text-xs shadow-sm backdrop-blur">
            <Legend className="bg-zinc-400">Cause list, display board &amp; roster</Legend>
            <Legend className="bg-zinc-300">Display board &amp; roster only</Legend>
            <Legend className="bg-zinc-900">Selected High Court</Legend>
          </div>
        </div>

        <p className="shrink-0 text-[11px] text-muted-foreground">
          Map: <a href="https://github.com/VictorCazanave/svg-maps" className="underline" target="_blank" rel="noreferrer">@svg-maps/india</a>{" "}
          by Victor Cazanave, <a href="https://creativecommons.org/licenses/by/4.0/" className="underline" target="_blank" rel="noreferrer">CC BY 4.0</a>
        </p>
      </section>

      {/* Court list */}
      <aside className="flex min-h-0 w-full shrink-0 flex-col border-t bg-background lg:w-[400px] lg:border-t-0 lg:border-l">
        <div className="shrink-0 space-y-3 border-b p-4">
          <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded-full bg-muted px-2 py-0.5">{courts.length} High Courts</span>
            <span className="rounded-full bg-muted px-2 py-0.5">{stats.causeLists} cause lists</span>
            <span className="rounded-full bg-muted px-2 py-0.5">{stats.displayBoards} display boards</span>
            <span className="rounded-full bg-muted px-2 py-0.5">{stats.rosters} rosters</span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a court or state"
              aria-label="Search courts"
              className="w-full rounded-xl border bg-muted/40 py-2 pr-3 pl-9 text-sm outline-none transition focus:bg-background focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No court matches “{query}”.</li>}
          {list.map(({ court, states }) => (
            <li key={court.id}>
              <Link
                to="/court/$id"
                params={{ id: String(court.id) }}
                onMouseEnter={() => setHovered(court.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(court.id)}
                className={
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 transition " +
                  (hovered === court.id ? "bg-zinc-900 text-white" : "hover:bg-muted")
                }
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{court.name}</p>
                  <p className={"truncate text-xs " + (hovered === court.id ? "text-white/60" : "text-muted-foreground")}>
                    {states.join(", ") || "—"}
                  </p>
                </div>
                <span className={"flex shrink-0 gap-1 " + (hovered === court.id ? "text-white/80" : "text-muted-foreground")}>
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
          ))}
        </ul>
      </aside>
    </main>
  );
}

function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2">
      <span className={"size-3 rounded-sm " + className} /> {children}
    </p>
  );
}

function Feature({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  return (
    <span title={on ? label : `${label}: not available`} className={on ? "" : "opacity-25"}>
      {children}
    </span>
  );
}
