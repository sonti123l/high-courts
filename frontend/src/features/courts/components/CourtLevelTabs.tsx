import type { Court } from "@highcourts/shared";

import { Link } from "@tanstack/react-router";
import { Landmark, Map as MapIcon } from "lucide-react";

const tab = "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition";

/** Home page switch: the High Courts' map (this page), or the Supreme Court's own page. */
export function CourtLevelTabs({ supremeCourt }: { supremeCourt: Court }) {
  return (
    <nav aria-label="Courts" className="mt-3 inline-flex shrink-0 self-start rounded-xl border bg-muted/60 p-1">
      <Link to="/" aria-current="page" className={`${tab} bg-background font-medium shadow-sm`}>
        <MapIcon className="size-4" /> High Courts
      </Link>
      <Link
        to="/court/$id"
        params={{ id: String(supremeCourt.id) }}
        className={`${tab} text-muted-foreground hover:text-foreground`}
      >
        <Landmark className="size-4" /> {supremeCourt.name}
      </Link>
    </nav>
  );
}
