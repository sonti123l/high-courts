import { allahabadCaseSearch } from "./allahabad/case-status.js";
import { andhraCaseSearch } from "./andhra/case-status.js";
import { bombayCaseSearch } from "./bombay/case-status.js";
import { chhattisgarhCaseSearch } from "./chhattisgarh/case-status.js";
import { madrasCaseSearch } from "./clists/case-status.js";
import { gauhatiCaseSearch } from "./gauhati/case-status.js";
import { gujaratCaseSearch } from "./gujarat/case-status.js";
import { himachalCaseSearch } from "./himachal/case-status.js";
import { karnatakaCaseSearch } from "./karnataka/case-status.js";
import { keralaCaseSearch } from "./kerala/case-status.js";
import { meghalayaCaseSearch } from "./meghalaya/case-status.js";
import { patnaCaseSearch } from "./patna/case-status.js";
import { rajasthanCaseSearch } from "./rajasthan/case-status.js";
import { sikkimCaseSearch } from "./sikkim/case-status.js";
import { supremeCourtCaseSearch } from "./supreme-court/case-status.js";
import type { CourtSearch } from "./types.js";

/**
 * The courts' own case searches, by the host of the court's case-status page
 * (high_courts.case_status_url). A bench of one of these courts is searched there first and on
 * eCourts when the court's site does not answer (the Supreme Court is not on eCourts). Courts whose case status is eCourts' own pages
 * (Calcutta, Jharkhand, Orissa, …) have nothing here.
 */
const BY_HOST: Record<string, CourtSearch> = {
  "www.allahabadhighcourt.in": allahabadCaseSearch,
  "digi-courts.aphc.ap.gov.in": andhraCaseSearch,
  "bombayhighcourt.gov.in": bombayCaseSearch,
  "highcourt.cg.gov.in": chhattisgarhCaseSearch,
  "hcmadras.tn.gov.in": madrasCaseSearch,
  "ghcservices.assam.gov.in": gauhatiCaseSearch,
  "gujarathc-casestatus.nic.in": gujaratCaseSearch,
  "judiciary.karnataka.gov.in": karnatakaCaseSearch,
  "hckinfo.keralacourts.in": keralaCaseSearch,
  "meghalayahighcourt.nic.in": meghalayaCaseSearch,
  "patnahighcourt.gov.in": patnaCaseSearch,
  "hcraj.nic.in": rajasthanCaseSearch,
  "highcourt.hp.gov.in": himachalCaseSearch,
  "hcs.gov.in": sikkimCaseSearch,
  "www.sci.gov.in": supremeCourtCaseSearch,
};

/** The search behind a court's case-status page, if there is a reader for it. */
export function courtSearchAt(caseStatusUrl: string | null): CourtSearch | undefined {
  if (!caseStatusUrl) return undefined;
  try {
    return BY_HOST[new URL(caseStatusUrl).hostname];
  } catch {
    return undefined;
  }
}
