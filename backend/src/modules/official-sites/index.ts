import type { BenchRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { bombayCauseLists, bombayFileUrl } from "./bombay/cause-lists.js";
import { clistsCauseLists } from "./clists/cause-lists.js";
import { datedPdfCauseLists } from "./dated-pdfs.js";
import { delhiCaseTypes, delhiSearchCase } from "./delhi/case-status.js";
import { delhiCauseLists } from "./delhi/cause-lists.js";
import { gauhatiCauseLists } from "./gauhati/cause-lists.js";
import { keralaCauseLists } from "./kerala/cause-lists.js";
import { andhraCauseLists, karnatakaCauseLists } from "./latest-pdf.js";
import { manipurCauseLists } from "./manipur/cause-lists.js";
import { mpCaseTypes, mpSearchCase } from "./mp/case-status.js";
import { mpCauseLists, mpListPage } from "./mp/cause-lists.js";
import { odishaCauseLists } from "./odisha/cause-lists.js";
import { sikkimCauseLists } from "./sikkim/cause-lists.js";
import { PDF_HOSTS } from "./supreme-court/case-parts.js";
import { supremeCourtCauseLists } from "./supreme-court/cause-lists.js";
import type { OfficialSite, SiteBenchRef } from "./types.js";
import { uttarakhandCauseLists } from "./uttarakhand/cause-lists.js";

export { courtSearchAt } from "./court-searches.js";
export type { CaseQuery, CourtBenchRef, CourtSearch, OfficialSite, SiteBenchRef } from "./types.js";
export { CaptchaRejected } from "./types.js";

/**
 * Every reader, by the name benches.site uses. Delhi, MP and the Supreme Court have no other source; the
 * others back up eCourts for courts it covers (read when eCourts does not answer). The courts'
 * own case searches, tried before eCourts, are listed in court-searches.ts.
 */
const SITES: Record<string, OfficialSite> = {
  delhi: { causeLists: delhiCauseLists, caseTypes: delhiCaseTypes, searchCase: delhiSearchCase },
  mp: { causeLists: mpCauseLists, listPage: mpListPage, caseTypes: mpCaseTypes, searchCase: mpSearchCase },
  andhra: { causeLists: andhraCauseLists },
  bombay: { causeLists: bombayCauseLists, fileUrl: bombayFileUrl },
  clists: { causeLists: clistsCauseLists },
  "dated-pdfs": { causeLists: datedPdfCauseLists },
  gauhati: { causeLists: gauhatiCauseLists },
  karnataka: { causeLists: karnatakaCauseLists },
  kerala: { causeLists: keralaCauseLists },
  manipur: { causeLists: manipurCauseLists },
  odisha: { causeLists: odishaCauseLists },
  sikkim: { causeLists: sikkimCauseLists },
  "supreme-court": { causeLists: supremeCourtCauseLists, pdfHosts: PDF_HOSTS },
  uttarakhand: { causeLists: uttarakhandCauseLists },
};

/** The reader and bench details for an official-site bench row. */
export function siteOf(row: BenchRow): { site: OfficialSite; bench: SiteBenchRef } {
  const site = row.site ? SITES[row.site] : undefined;
  if (!site || !row.siteUrl)
    throw new HttpError(500, `Bench ${row.id} (${row.name}) has no known official-site reader`);
  return { site, bench: { id: row.id, name: row.name, siteUrl: row.siteUrl, siteCode: row.siteCode } };
}
