import type { BenchRow } from "../../db/schema/index.js";
import { HttpError } from "../../shared/http/http-error.js";
import { delhiCaseTypes, delhiSearchCase } from "./delhi/case-status.js";
import { delhiCauseLists } from "./delhi/cause-lists.js";
import { mpCaseTypes, mpSearchCase } from "./mp/case-status.js";
import { mpCauseLists, mpListPage } from "./mp/cause-lists.js";
import type { OfficialSite, SiteBenchRef } from "./types.js";

export type { CaseQuery, OfficialSite, SiteBenchRef } from "./types.js";

/** Every reader, by the name benches.site uses. */
const SITES: Record<string, OfficialSite> = {
  delhi: { causeLists: delhiCauseLists, caseTypes: delhiCaseTypes, searchCase: delhiSearchCase },
  mp: { causeLists: mpCauseLists, listPage: mpListPage, caseTypes: mpCaseTypes, searchCase: mpSearchCase },
};

/** The reader and bench details for an official-site bench row. */
export function siteOf(row: BenchRow): { site: OfficialSite; bench: SiteBenchRef } {
  const site = row.site ? SITES[row.site] : undefined;
  if (!site || !row.siteUrl)
    throw new HttpError(500, `Bench ${row.id} (${row.name}) has no known official-site reader`);
  return { site, bench: { id: row.id, name: row.name, siteUrl: row.siteUrl, siteCode: row.siteCode } };
}
