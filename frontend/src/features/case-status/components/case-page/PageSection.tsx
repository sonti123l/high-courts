import type { CasePageSection } from "@highcourts/shared";
import { FieldsBlock, ListBlock, TextBlock } from "./blocks";
import { TableBlock, type ViewPdf } from "./TableBlock";

interface Props {
  id: string;
  section: CasePageSection;
  activeKey: string | null;
  onView: (view: ViewPdf) => void;
}

/** How many entries a section has, for its heading and the section bar; none for label/value sections. */
export function countOf(section: CasePageSection): number | undefined {
  if (section.kind === "table") return section.rows.length;
  if (section.kind === "list") return section.items.length;
  return undefined;
}

/** eCourts sets its "Case Status" block apart in colour; so does this page. */
const isStatus = (title: string) => /^case status$/i.test(title.trim());

/** One section of eCourts' case page: its heading as eCourts writes it, and its content. */
export function PageSection({ id, section, activeKey, onView }: Props) {
  const count = countOf(section);
  const status = isStatus(section.title);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-14 overflow-hidden rounded-2xl border shadow-sm ${status ? "border-amber-200 bg-amber-50/60" : "bg-background"}`}
    >
      <h3
        id={`${id}-title`}
        className={`flex items-center gap-2 border-b px-4 py-3 font-medium text-sm ${status ? "border-amber-200 text-amber-900" : ""}`}
      >
        {section.title}
        {count !== undefined && (
          <span className="rounded-full bg-muted px-1.5 py-px text-[11px] text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </h3>
      <div className={section.kind === "table" ? "px-4" : "p-4"}>
        {section.kind === "fields" && <FieldsBlock fields={section.fields} />}
        {section.kind === "list" && <ListBlock items={section.items} />}
        {section.kind === "text" && <TextBlock text={section.text} />}
        {section.kind === "table" && (
          <TableBlock id={id} headers={section.headers} rows={section.rows} activeKey={activeKey} onView={onView} />
        )}
      </div>
    </section>
  );
}
