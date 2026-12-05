import type { CaseSearchResult } from "@highcourts/shared";
import { type CSSProperties, useEffect, useState } from "react";
import { DocumentViewer } from "../../document-viewer/DocumentViewer";
import { caseOrderDocument } from "../../document-viewer/open-document";
import type { CaseSource } from "../lib/case-source";
import { CaseView } from "./CaseView";
import type { ViewPdf } from "./case-page/TableBlock";
import { ResultToolbar } from "./ResultToolbar";

interface Props {
  result: CaseSearchResult;
  /** When the source gave this answer. */
  fetchedAt: number;
  /** Why an older answer is shown. */
  notice?: string;
  /** A refresh is running: the case stays on screen, slightly dimmed, until the new one arrives. */
  refreshing: boolean;
  refreshError?: string;
  source: CaseSource;
  onRefresh: () => void;
}

/**
 * The case on the left; an order's PDF slides in on the right (full screen on small screens),
 * the same way cause lists open. Several matches (old and new numbering) get a picker on top.
 */
export function CaseResultView({ result, fetchedAt, notice, refreshing, refreshError, source, onRefresh }: Props) {
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState<ViewPdf | null>(null);
  const record = result.cases[Math.min(index, result.cases.length - 1)];
  const viewing = order !== null;
  const columns = {
    "--cols": viewing ? "minmax(0, 2fr) minmax(0, 3fr)" : "minmax(0, 1fr) minmax(0, 0fr)",
  } as CSSProperties;

  // Opening an order narrows the case and moves everything; bring the clicked link back into view.
  const openKey = order?.key;
  useEffect(() => {
    if (!openKey) return;
    const timer = setTimeout(() => {
      const links = document.querySelectorAll<HTMLElement>(`[data-pdf-key="${CSS.escape(openKey)}"]`);
      [...links].find((el) => el.offsetParent)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 550); // after the column animation
    return () => clearTimeout(timer);
  }, [openKey]);

  const pick = (i: number) => {
    setIndex(i);
    setOrder(null);
  };

  return (
    <div
      style={columns}
      className="grid grid-cols-1 items-start gap-4 transition-[grid-template-columns] duration-500 ease-out lg:grid-cols-[var(--cols)]"
    >
      <div className="min-w-0">
        <ResultToolbar
          cnr={record.cnr}
          source={source}
          fetchedAt={fetchedAt}
          notice={notice}
          refreshing={refreshing}
          refreshError={refreshError}
          onRefresh={onRefresh}
        />
        {result.cases.length > 1 && (
          <div role="tablist" aria-label="Matching cases" className="mb-3 flex flex-wrap gap-2">
            {result.cases.map((c, i) => (
              <button
                key={c.cnr || c.caseNumber}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => pick(i)}
                className={`rounded-full border px-3 py-1 text-sm transition ${i === index ? "border-zinc-900 bg-zinc-900 text-white" : "bg-background hover:bg-muted"}`}
              >
                {c.caseNumber}
              </button>
            ))}
          </div>
        )}
        <div className={`transition-opacity duration-300 ${refreshing ? "opacity-60" : ""}`}>
          <CaseView record={record} activeKey={order?.key ?? null} onView={setOrder} />
        </div>
      </div>
      <div
        className={
          viewing
            ? // phones: over the page; wide screens: pinned beside the case while it scrolls
              "fixed inset-0 z-50 bg-black/40 p-3 lg:sticky lg:top-0 lg:z-auto lg:h-[calc(100dvh-9rem)] lg:bg-transparent lg:p-0"
            : "hidden lg:block"
        }
      >
        {order && (
          <DocumentViewer
            key={order.key}
            doc={caseOrderDocument(record, order.headers, order.row, order.pdfPath)}
            onClose={() => setOrder(null)}
          />
        )}
      </div>
    </div>
  );
}
