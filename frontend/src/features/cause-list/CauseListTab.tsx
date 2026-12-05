import type { CauseListEntry, Court } from "@highcourts/shared";
import { useCallback, useState } from "react";
import { causeListDocument, type OpenDocument } from "../document-viewer/open-document";
import { ComingSoonSearch } from "./components/ComingSoonSearch";
import { DateNavigator } from "./components/DateNavigator";
import { EntireListView } from "./components/EntireListView";
import { ListModeTabs } from "./components/ListModeTabs";
import { useCauseList } from "./hooks/useCauseList";
import { entryId } from "./lib/entry-id";
import type { ListMode } from "./lib/list-modes";

/** The "Cause list" tab of a court: pick the type and date, browse the lists, open one. */
export function CauseListTab({ court }: { court: Court }) {
  const [mode, setMode] = useState<ListMode>("entire");
  const lists = useCauseList(court.id, court.benches.length > 0);
  const [doc, setDoc] = useState<{ id: string; doc: OpenDocument } | null>(null);

  const onView = useCallback(
    (entry: CauseListEntry, benchName: string) =>
      setDoc({ id: entryId(entry), doc: causeListDocument(entry, benchName) }),
    [],
  );
  const onClose = useCallback(() => setDoc(null), []);
  // A new date or a refresh replaces the lists, so close the open one.
  const changeDate = (isoDate: string) => {
    setDoc(null);
    lists.changeDate(isoDate);
  };
  const refresh = () => {
    setDoc(null);
    lists.refresh();
  };

  return (
    <>
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <ListModeTabs
          mode={mode}
          onChange={setMode}
          total={lists.result && !lists.loading ? lists.result.total : null}
        />
        <DateNavigator date={lists.date} loading={lists.loading} onChange={changeDate} onRefresh={refresh} />
      </div>

      <div className="min-h-0 flex-1">
        {mode === "entire" && (
          <EntireListView
            result={lists.result}
            loading={lists.loading}
            error={lists.error}
            doc={doc}
            onView={onView}
            onClose={onClose}
          />
        )}
        {/* {mode === "case" && (
          <ComingSoonSearch
            title="Case wise cause list"
            description={`Find where a case is listed in ${court.name}'s cause list for the selected date.`}
            fields={[
              { label: "Case type", placeholder: "e.g. WP, CRL.A" },
              { label: "Case number", placeholder: "e.g. 1260" },
              { label: "Year", placeholder: "e.g. 2026" },
              { label: "Bench", placeholder: "All benches" },
            ]}
          />
        )}
        {mode === "advocate" && (
          <ComingSoonSearch
            title="Advocate wise cause list"
            description={`Every case an advocate has in ${court.name}'s cause list for the selected date.`}
            fields={[
              { label: "Advocate name", placeholder: "e.g. SHARMA" },
              { label: "Advocate code", placeholder: "Enrolment / AOR code" },
            ]}
          />
        )} */}
      </div>
    </>
  );
}
