import type { Step } from "@highcourts/shared";
import type { CourtSearchSeed } from "../../types.js";

/** Daily List → pick date → open a search page. */
const tsOpen = (page: string): Step[] => [
  { action: "click", selector: 'a[href="/causelist/showDailyCauseList"]', navigates: true },
  { action: "date", selector: "#inputState", format: "DD-MM-YYYY", mode: "select" },
  { action: "click", selector: `a[href="/causelist/${page}"]`, navigates: true },
];

export const telangana: CourtSearchSeed = {
  courtName: "telangana high court",
  notes: "No CAPTCHA. Only the last few list dates are offered.",
  searches: [
    {
      kind: "entire",
      label: "Daily List · Court Wise",
      verified: true,
      notes: "The site publishes the full list court by court; pick the court.",
      fields: [
        { input: "bench", label: "Court", default: "COURT NO. 1", placeholder: "e.g. COURT NO. 1", required: true },
      ],
      steps: [
        ...tsOpen("courtCauseList"),
        // Choosing a court submits the form.
        { action: "select", selector: "#court", input: "bench", by: "label", navigates: true },
      ],
    },
    {
      kind: "caseNumber",
      label: "Daily List · Case Wise",
      verified: true,
      fields: [
        // WA/1260/2026 was listed in Court No. 1 on 02-12-2026.
        {
          input: "caseNumber",
          label: "Case no",
          default: "WA/1260/2026",
          placeholder: "e.g. WP/12345/2025 (no spaces)",
          required: true,
        },
      ],
      steps: [
        ...tsOpen("caseCauseList"),
        { action: "fill", selector: "#caseNumber", input: "caseNumber" },
        { action: "submit", selector: '#caseNoWiseFormId input[type="submit"]', navigates: true },
      ],
    },
    {
      kind: "advocateName",
      label: "Daily List · Advocate Name Wise",
      verified: true,
      fields: [{ input: "advocateName", label: "Advocate name", default: "MOHAMMAD ADNAN", required: true }],
      steps: [
        ...tsOpen("advocateCauseList"),
        { action: "fill", selector: "#advocate", input: "advocateName" },
        { action: "submit", selector: '#advocateNameFormId input[type="submit"]', navigates: true },
      ],
    },
    {
      kind: "advocateCode",
      label: "Daily List · Advocate Code Wise",
      verified: true,
      fields: [{ input: "advocateCode", label: "Advocate code", required: true }],
      steps: [
        ...tsOpen("advocateCodeCauseList"),
        { action: "fill", selector: "#advocateCode", input: "advocateCode" },
        { action: "submit", selector: '#advocateCodeWiseFormId input[type="submit"]', navigates: true },
      ],
    },
  ],
};
