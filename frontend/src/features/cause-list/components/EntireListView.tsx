import type { CauseListEntry, CourtCauseList } from "@highcourts/shared";
import type { CSSProperties } from "react";
import { DocumentViewer } from "../../document-viewer/DocumentViewer";
import type { OpenDocument } from "../../document-viewer/open-document";
import { CauseListPanel } from "./CauseListPanel";

interface Props {
  result: CourtCauseList | null;
  loading: boolean;
  error: string | null;
  doc: { id: string; doc: OpenDocument } | null;
  onView: (entry: CauseListEntry, benchName: string) => void;
  onClose: () => void;
}

/** The list on the left; the open PDF slides in on the right (full screen on small screens). */
export function EntireListView({ result, loading, error, doc, onView, onClose }: Props) {
  const viewing = doc !== null;
  const columns = {
    "--cols": viewing ? "minmax(0, 2fr) minmax(0, 3fr)" : "minmax(0, 1fr) minmax(0, 0fr)",
  } as CSSProperties;

  return (
    <div
      style={columns}
      className="grid h-full grid-cols-1 gap-4 transition-[grid-template-columns] duration-500 ease-out lg:grid-cols-[var(--cols)]"
    >
      <div className="min-h-0 min-w-0">
        <CauseListPanel
          result={result}
          loading={loading}
          error={error}
          selected={doc?.id ?? null}
          compact={viewing}
          onView={onView}
        />
      </div>
      <div
        className={
          viewing
            ? "fixed inset-0 z-50 bg-black/40 p-3 lg:static lg:z-auto lg:min-h-0 lg:bg-transparent lg:p-0"
            : "hidden lg:block"
        }
      >
        {doc && <DocumentViewer key={doc.id} doc={doc.doc} onClose={onClose} />}
      </div>
    </div>
  );
}
