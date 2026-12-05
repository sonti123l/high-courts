import type { Court } from "@highcourts/shared";
import { CalendarRange, FileSearch, MonitorPlay, ScrollText } from "lucide-react";

export type Section = "cause-list" | "case-status" | "display-board" | "roster";

/** The tabs of a court page and whether the court has each. */
export const sectionsOf = (court: Court) => [
  { id: "cause-list" as const, label: "Cause list", Icon: ScrollText, available: court.hasCauseList },
  // Case status searches the same eCourts benches the cause list reads.
  { id: "case-status" as const, label: "Case status", Icon: FileSearch, available: court.benches.length > 0 },
  { id: "display-board" as const, label: "Display board", Icon: MonitorPlay, available: !!court.displayBoard },
  { id: "roster" as const, label: "Roster", Icon: CalendarRange, available: !!court.roster },
];

/** Courts without an eCourts cause list open on their display board. */
export const defaultSection = (court: Court): Section => (court.hasCauseList ? "cause-list" : "display-board");
