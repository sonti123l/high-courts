import type { CauseListEntry } from "@highcourts/shared";

/** A PDF to show in the viewer: a cause list, a roster, a notice… */
export interface OpenDocument {
  /** Backend path that serves the PDF. */
  pdfPath: string;
  title: string;
  subtitle?: string;
  fileName: string;
}

export function causeListDocument(entry: CauseListEntry, benchName: string): OpenDocument {
  return {
    pdfPath: entry.pdfPath,
    title: entry.bench,
    subtitle: `${entry.listType} · ${benchName} · ${entry.date}`,
    fileName: `causelist_${entry.date}_${entry.srNo}.pdf`,
  };
}
