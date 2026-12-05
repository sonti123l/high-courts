import type { CasePageSection } from "@highcourts/shared";
import { countOf } from "./PageSection";

interface Props {
  sections: CasePageSection[];
  idOf: (index: number) => string;
}

/**
 * The page's sections in eCourts' order, as a bar that stays on top while scrolling: one tap
 * jumps to the hearings or the orders of a long case.
 */
export function SectionBar({ sections, idOf }: Props) {
  const jump = (index: number) =>
    document.getElementById(idOf(index))?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <nav
      aria-label="Sections of the case page"
      className="sticky top-0 z-10 mb-3 flex gap-1 overflow-x-auto rounded-xl border bg-background/95 p-1.5 shadow-sm backdrop-blur [scrollbar-width:none]"
    >
      {sections.map((s, i) => {
        const count = countOf(s);
        return (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: sections are fixed for one case
            key={i}
            type="button"
            onClick={() => jump(i)}
            className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-muted-foreground text-xs transition hover:bg-muted hover:text-foreground"
          >
            {s.title}
            {count ? <span className="ml-1 opacity-60 tabular-nums">{count}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}
