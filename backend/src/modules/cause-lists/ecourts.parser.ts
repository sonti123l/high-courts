import type { CauseListEntry } from "@highcourts/shared";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";

/** Path on this API that serves one list's PDF. */
export function pdfPath(bench: EcourtsBenchCodes, date: string, filename: string): string {
  const { state, dist, court } = bench;
  return `/api/cause-list/pdf?${new URLSearchParams({ state, dist, court, date, filename })}`;
}

/**
 * eCourts answers the date query in plain text: records separated by "^#", fields by "~":
 *   srNo ~ bench (judges) ~ list type ~ DD-MM-YYYY ~ encrypted filename ~ …
 * Throws with eCourts' own message when it answers "ERROR…".
 */
export function parseCauseLists(text: string, bench: EcourtsBenchCodes): CauseListEntry[] {
  if (/^\s*ERROR/i.test(text)) {
    throw new Error(text.replace(/^\s*ERROR\W*/i, "").trim() || "eCourts returned an error");
  }
  return records(text).map(([srNo, judges, listType, date, filename]) => ({
    srNo,
    bench: judges,
    listType,
    date,
    pdfPath: pdfPath(bench, date, decodeURIComponent(filename)),
  }));
}

const records = (text: string) =>
  text
    .split("^#")
    .map((record) => record.split("~").map((field) => field.trim()))
    .filter((fields) => fields.length >= 5 && fields[4]);

/** The judges and list type of the list with this (decoded) filename in a date query's answer. */
export function findListByFilename(text: string, filename: string): { judges: string; listType: string } | undefined {
  const fields = records(text).find((f) => decodeURIComponent(f[4]) === filename);
  return fields && { judges: fields[1], listType: fields[2] };
}
