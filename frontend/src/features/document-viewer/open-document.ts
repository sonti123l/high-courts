import type { CaseCell, CaseRecord, CauseListEntry } from "@highcourts/shared";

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

/**
 * A PDF linked from a row of the case page (an order). Titled with the row's own values:
 * its first column ("Order Number" 1) and the other cells, e.g. the judge and the date.
 */
export function caseOrderDocument(
  record: CaseRecord,
  headers: string[],
  row: CaseCell[],
  pdfPath: string,
): OpenDocument {
  const [first, ...rest] = row;
  const others = rest.filter((c) => !c.pdfPath && c.text && c.text !== record.caseNumber).map((c) => c.text);
  return {
    pdfPath,
    title: `${headers[0] ?? ""} ${first?.text ?? ""} · ${record.caseNumber}`.trim(),
    subtitle: others.join(" · "),
    fileName: `${record.caseNumber.replaceAll("/", "-")}_${first?.text || "document"}.pdf`.replace(/[^\w.-]+/g, "_"),
  };
}
