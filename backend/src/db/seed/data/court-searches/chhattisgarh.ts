import type { Step } from "@highcourts/shared";
import type { CourtSearchSeed } from "../../types.js";

/** Daily list → pick date → NEXT → search tabs page. */
const cgOpen: Step[] = [
  { action: "click", selector: 'label[for="dailylist"]' },
  { action: "date", selector: "#ct_date", format: "YYYY-MM-DD", mode: "select" },
  { action: "click", selector: 'form[name="clistform"] button[type="submit"]', navigates: true },
];

export const chhattisgarh: CourtSearchSeed = {
  courtName: "chhattisgarh high court",
  notes: "No CAPTCHA. Only dates that have a published list can be chosen. No advocate-code search.",
  searches: [
    {
      kind: "entire",
      label: "Daily List · Entire Causelist",
      verified: true,
      fields: [],
      steps: [
        ...cgOpen,
        { action: "click", selector: "#entire_cl-tab" },
        { action: "submit", selector: "a.search_entire_causelist", popup: true },
      ],
    },
    {
      kind: "caseNumber",
      label: "Daily List · Case No. Wise",
      verified: true,
      fields: [
        // TAXC 141/2026 was listed on 02-12-2026 (Chief Justice's court).
        { input: "caseType", label: "Case type", default: "TAXC", placeholder: "e.g. WA, WPC, TAXC", required: true },
        { input: "caseNumber", label: "Case no", default: "141", required: true },
        { input: "caseYear", label: "Case year", default: "2026", required: true },
      ],
      steps: [
        ...cgOpen,
        { action: "click", selector: "#caseno_wise-tab" },
        { action: "select", selector: "#case_type", input: "caseType" },
        { action: "fill", selector: "#case_num", input: "caseNumber" },
        { action: "fill", selector: "#case_year", input: "caseYear" },
        { action: "submit", selector: "a.case_no_wise_submit", popup: true },
      ],
    },
    {
      kind: "advocateName",
      label: "Daily List · Lawyer Wise",
      verified: true,
      fields: [
        // "SHARMA" returned a 279-row list for 02-12-2026.
        { input: "advocateName", label: "Lawyer name", default: "SHARMA", required: true },
      ],
      steps: [
        ...cgOpen,
        { action: "click", selector: "#lawyer_wise-tab" },
        { action: "fill", selector: "#lawyer_name", input: "advocateName" },
        { action: "submit", selector: "a.lawyer_wise_submit", popup: true },
      ],
    },
  ],
};
