import type { Court } from "@highcourts/shared";
import { useState } from "react";
import { CauseListTab } from "../cause-list/CauseListTab";
import { CourtFrame } from "../court-site/CourtFrame";
import { CourtHeader } from "./components/CourtHeader";
import { MissingSection } from "./components/MissingSection";
import { SectionTabs } from "./components/SectionTabs";
import { defaultSection, type Section } from "./sections";

function SectionContent({ court, section }: { court: Court; section: Section }) {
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
  return <CourtFrame key={`${court.id}-${section}`} courtId={court.id} title={title} link={link} />;
}

/** One High Court: header, section tabs, and the open section. */
export function CourtPage({ court }: { court: Court }) {
  const [section, setSection] = useState<Section>(() => defaultSection(court));

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="shrink-0 border-b bg-background">
        <CourtHeader court={court} />
        <SectionTabs court={court} active={section} onChange={setSection} />
      </header>
      <main className="flex min-h-0 flex-1 flex-col bg-muted/40 p-3 sm:p-4">
        <SectionContent court={court} section={section} />
      </main>
    </div>
  );
}
