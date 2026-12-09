import type { Court } from "@highcourts/shared";
import { useState } from "react";
import type { CaseQuery } from "../case-status/api";
import { CaseStatusTab } from "../case-status/CaseStatusTab";
import { CauseListTab } from "../cause-list/CauseListTab";
import { CourtFrame } from "../court-site/CourtFrame";
import { CourtHeader } from "./components/CourtHeader";
import { MissingSection } from "./components/MissingSection";
import { SectionTabs } from "./components/SectionTabs";
import { type CourtSearch, typeForUrl } from "./court-search";
import { defaultSection, type Section } from "./sections";

type Navigate = (search: CourtSearch, options: { replace: boolean }) => void;

interface Props {
  court: Court;
  search: CourtSearch;
  onSearchChange: Navigate;
}

/** The case in the URL, if it names one of this court's benches. */
function caseQueryOf(court: Court, search: CourtSearch): CaseQuery | null {
  const { bench, type, no, year } = search;
  if (!bench || !type || !no || !year || !court.benches.some((b) => b.id === bench)) return null;
  return { benchId: bench, caseType: String(type), caseNumber: String(no), year: String(year) };
}

function SectionContent({ court, section, ...url }: Props & { section: Section }) {
  if (section === "cause-list") {
    return court.hasCauseList ? (
      <CauseListTab court={court} />
    ) : (
      <MissingSection
        title="No eCourts cause list yet"
        text={`${court.name} has no eCourts bench yet. Add one with POST /api/benches.`}
      />
    );
  }
  if (section === "case-status") {
    if (court.benches.length === 0) {
      return (
        <MissingSection
          title="No eCourts case status yet"
          text={`${court.name} has no eCourts bench, so its cases can't be looked up here yet.`}
        />
      );
    }
    // Each search is a new history entry, so the back button returns to the previous case.
    const onQuery = (q: CaseQuery) =>
      url.onSearchChange(
        {
          tab: "case-status",
          bench: q.benchId,
          type: typeForUrl(q.caseType),
          no: Number(q.caseNumber),
          year: Number(q.year),
        },
        { replace: false },
      );
    return <CaseStatusTab court={court} query={caseQueryOf(court, url.search)} onQuery={onQuery} />;
  }
  const link = section === "display-board" ? court.displayBoard : court.roster;
  const title = section === "display-board" ? "Display board" : "Roster";
  if (!link) {
    return (
      <MissingSection
        title={`No ${title.toLowerCase()} found`}
        text={`${court.name} doesn’t publish a ${title.toLowerCase()} that we could find.`}
      />
    );
  }
  return <CourtFrame courtId={court.id} title={title} link={link} />;
}

/**
 * One High Court: header, section tabs, and the open section. A tab stays alive (hidden) once
 * opened, so switching back is instant: the cause list is not fetched again, the display board
 * does not reload, and a case search keeps its result.
 */
export function CourtPage({ court, search, onSearchChange }: Props) {
  const section = search.tab ?? defaultSection(court);
  const [opened, setOpened] = useState<Section[]>([section]);
  if (!opened.includes(section)) setOpened([...opened, section]);

  // Switching tabs replaces the history entry: the back button should not step through tab clicks.
  const changeTab = (tab: Section) => onSearchChange({ ...search, tab }, { replace: true });

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="shrink-0 border-b bg-background">
        <CourtHeader court={court} />
        <SectionTabs court={court} active={section} onChange={changeTab} />
      </header>
      <main className="flex min-h-0 flex-1 flex-col bg-muted/40 p-3 sm:p-4">
        {opened.map((s) => (
          <div key={s} hidden={s !== section} className="flex min-h-0 flex-1 flex-col">
            <SectionContent court={court} section={s} search={search} onSearchChange={onSearchChange} />
          </div>
        ))}
      </main>
    </div>
  );
}
