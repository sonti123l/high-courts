import type { CauseListEntry } from "@highcourts/shared";

/** eCourts sometimes lists the same file twice in a bench, so Sr no + file identifies a row. */
export const entryId = (entry: CauseListEntry) => `${entry.srNo}|${entry.pdfPath}`;
