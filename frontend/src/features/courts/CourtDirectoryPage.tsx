import type { Court } from "@highcourts/shared";
import { useNavigate } from "@tanstack/react-router";
import { Scale } from "lucide-react";
import { useState } from "react";
import { IndiaMap } from "../india-map/IndiaMap";
import { CourtList } from "./components/CourtList";
import { MapLegend } from "./components/MapLegend";

/** Home page: a map of India on the left, the list of High Courts on the right. */
export function CourtDirectoryPage({ courts }: { courts: Court[] }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<number | null>(null);
  const open = (id: number) => navigate({ to: "/court/$id", params: { id: String(id) } });

  return (
    <main className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      <section className="relative flex min-h-0 flex-1 flex-col p-4 sm:p-6">
        <header className="flex shrink-0 items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-zinc-900 text-white shadow">
            <Scale className="size-5" />
          </span>
          <div>
            <h1 className="font-semibold text-xl tracking-tight sm:text-2xl">High Courts of India</h1>
            <p className="text-muted-foreground text-sm">
              Click a state to open its High Court’s cause lists, display board and roster.
            </p>
          </div>
        </header>

        <div className="relative min-h-[320px] flex-1 py-4">
          <IndiaMap courts={courts} activeCourtId={hovered} onHoverCourt={setHovered} onSelectCourt={open} />
          <MapLegend />
        </div>

        <p className="shrink-0 text-[11px] text-muted-foreground">
          Map:{" "}
          <a href="https://github.com/VictorCazanave/svg-maps" className="underline" target="_blank" rel="noreferrer">
            @svg-maps/india
          </a>{" "}
          by Victor Cazanave,{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" className="underline" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </p>
      </section>

      <CourtList courts={courts} hoveredId={hovered} onHover={setHovered} />
    </main>
  );
}
