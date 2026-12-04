import type { Bench, Court, CourtLink } from "@highcourts/shared";
import type { BenchRow, HighCourtRow } from "../../db/schema/index.js";
import { parseEcourtsBenchUrl } from "../benches/ecourts-url.js";

const link = (url: string | null, note: string | null): CourtLink | null =>
  url ? { url, ...(note ? { note } : {}) } : null;

/** Database rows → the Court shape the API returns (see @highcourts/shared). */
export function toCourt(court: HighCourtRow, benchRows: BenchRow[]): Court {
  const benches: Bench[] = [];
  const invalidBenches: string[] = [];
  for (const row of benchRows) {
    const codes = parseEcourtsBenchUrl(row.ecourtsUrl);
    if (codes) benches.push({ id: row.id, name: row.name, link: row.ecourtsUrl, ...codes });
    else invalidBenches.push(row.name);
  }
  return {
    id: court.id,
    name: court.name,
    stateCodes: court.stateCodes,
    hasCauseList: benchRows.length > 0,
    benches,
    websiteCauseList: link(court.websiteCauseListUrl, null),
    displayBoard: link(court.displayBoardUrl, court.displayBoardNote),
    roster: link(court.rosterUrl, court.rosterNote),
    invalidBenches,
  };
}
