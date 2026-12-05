import type { CaseRecord } from "@highcourts/shared";
import { PageSection } from "./case-page/PageSection";
import { SectionBar } from "./case-page/SectionBar";
import type { ViewPdf } from "./case-page/TableBlock";

interface Props {
  record: CaseRecord;
  activeKey: string | null;
  onView: (view: ViewPdf) => void;
}

/**
 * One case as its source shows it: the case number and parties from the search answer, the
 * bench from the page's heading, then every section of the page in the source's order.
 */
export function CaseView({ record, activeKey, onView }: Props) {
  const idOf = (index: number) => `case-${(record.cnr || record.caseNumber).replace(/\W+/g, "-")}-${index}`;
  return (
    // a container: with an order open beside it the case is narrow, so its grids follow its own width
    <div className="@container">
      <header className="mb-3 rounded-2xl border bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-semibold text-xl tracking-tight">{record.caseNumber}</h2>
          {record.cnr && (
            <span className="font-mono text-muted-foreground text-xs" title="CNR">
              {record.cnr}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-muted-foreground text-xs">{record.benchName}</p>
        {record.title && <p className="mt-2 text-sm leading-relaxed">{record.title}</p>}
      </header>

      <SectionBar sections={record.sections} idOf={idOf} />

      <div className="space-y-3">
        {record.sections.map((section, i) => (
          <PageSection
            // biome-ignore lint/suspicious/noArrayIndexKey: sections are fixed for one case, in eCourts' order
            key={i}
            id={idOf(i)}
            section={section}
            activeKey={activeKey}
            onView={onView}
          />
        ))}
      </div>
    </div>
  );
}
