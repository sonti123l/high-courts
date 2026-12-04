import type { Court } from "@highcourts/shared";
import { type Section, sectionsOf } from "../sections";

export function SectionTabs({
  court,
  active,
  onChange,
}: {
  court: Court;
  active: Section;
  onChange: (s: Section) => void;
}) {
  return (
    <div role="tablist" aria-label="Section" className="mt-2 flex gap-1 overflow-x-auto px-4 sm:px-6">
      {sectionsOf(court).map(({ id, label, Icon, available }) => {
        const selected = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(id)}
            className={`relative inline-flex shrink-0 items-center gap-2 px-3 py-2.5 text-sm transition ${selected ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="size-4" />
            {label}
            {!available && (
              <span className="rounded-full bg-muted px-1.5 py-px text-[10px] text-muted-foreground">Not found</span>
            )}
            <span
              className={`-bottom-px absolute inset-x-2 h-0.5 rounded-full ${selected ? "bg-zinc-900" : "bg-transparent"}`}
            />
          </button>
        );
      })}
    </div>
  );
}
