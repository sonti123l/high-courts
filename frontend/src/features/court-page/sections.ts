import type { Court } from "@highcourts/shared";
import { CalendarRange, MonitorPlay, ScrollText } from "lucide-react";

export type Section = "cause-list" | "display-board" | "roster";

/** The tabs of a court page and whether the court has each. */
export const sectionsOf = (court: Court) => [
  { id: "cause-list" as const, label: "Cause list", Icon: ScrollText, available: court.hasCauseList },
  { id: "display-board" as const, label: "Display board", Icon: MonitorPlay, available: !!court.displayBoard },
  { id: "roster" as const, label: "Roster", Icon: CalendarRange, available: !!court.roster },
];

/** Courts without an eCourts cause list open on their display board. */
export const defaultSection = (court: Court): Section => (court.hasCauseList ? "cause-list" : "display-board");
