import type { BenchCauseList } from "@highcourts/shared";
import { ChevronDown, ExternalLink } from "lucide-react";

interface Props {
  bench: BenchCauseList;
  open: boolean;
  /** A list from this bench is open in the viewer (shown as a dot while collapsed). */
  viewing: boolean;
  onToggle: () => void;
}

function CountBadge({ bench }: { bench: BenchCauseList }) {
  const count = bench.entries.length;
  const tone = bench.error
    ? "bg-destructive/10 text-destructive"
    : count
      ? "bg-zinc-900 text-white"
      : "bg-muted text-muted-foreground";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ${tone}`}>
      {bench.error ? "error" : `${count} list${count === 1 ? "" : "s"}`}
    </span>
  );
}

/** Sticky bench row: the whole row toggles the section; the link icon opens the bench's source page. */
export function BenchHeader({ bench, open, viewing, onToggle }: Props) {
  const { name, link } = bench.bench;
  const where = bench.bench.source === "site" ? "the court's website" : "eCourts";
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a larger click target for the button inside, which handles the keyboard
    <div
      onClick={onToggle}
      className="sticky top-0 z-10 flex cursor-pointer items-center gap-2 border-transparent border-b bg-background px-4 py-3 transition hover:bg-muted"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-expanded={open}
        className="flex min-w-0 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
        />
        <span className="min-w-0">
          <span className="block truncate font-medium text-sm">{name}</span>
          <span className="block text-muted-foreground text-xs">
            {bench.bench.source === "ecourts" ? `eCourts court code ${bench.bench.court}` : "From the court's website"}
          </span>
        </span>
      </button>
      <a
        href={link}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        title={`Open this bench's cause-list page on ${where}`}
        aria-label={`Open ${name} on ${where}`}
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-foreground"
      >
        <ExternalLink className="size-3.5" />
      </a>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {viewing && !open && (
          <span className="size-2 rounded-full bg-zinc-900" title="Viewing a list from this bench" />
        )}
        <CountBadge bench={bench} />
      </span>
    </div>
  );
}
