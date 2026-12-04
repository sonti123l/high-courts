import type { InputKey, Step } from "@highcourts/shared";
import type { CourtSearchSeed } from "../../types.js";

/** Pick the date on netbd.php and press GO (the Daily list is selected by default). */
const hpOpen: Step[] = [
  { action: "date", selector: 'select[name="m_causedt"]', format: "DD-MM-YYYY", mode: "select" },
  { action: "click", selector: 'input[value="GO"]', navigates: true },
];
/** Case / lawyer search: open the search page, type the text, result opens in a new tab. */
const hpSearch = (kind: "casewise" | "lawwise", input: InputKey): Step[] => [
  ...hpOpen,
  { action: "click", selector: `input[onclick*="${kind}"]`, navigates: true },
  { action: "fill", selector: 'input[name="m_crtno"]', input },
  { action: "submit", selector: 'input[value="Submit"]', popup: true },
];

export const himachalPradesh: CourtSearchSeed = {
  courtName: "himachal pradesh high court",
  notes: "No CAPTCHA. Daily (main) list for Shimla. Case and lawyer searches are the site's free-text searches.",
  searches: [
    {
      kind: "entire",
      label: "Entire Cause List (PDF)",
      verified: true,
      fields: [],
      steps: hpOpen,
      result: { links: 'a[href*="pdfcauselistaction.php"]', tables: false },
    },
    {
      kind: "caseNumber",
      label: "Case No. Wise List",
      verified: true,
      fields: [
        // CWP-8504 of 2026 was listed on 02-12-2026.
        {
          input: "caseNumber",
          label: "Case number",
          default: "CWP-8504 of 2026",
          placeholder: "e.g. CWP-8504 of 2026",
          required: true,
        },
      ],
      steps: hpSearch("casewise", "caseNumber"),
    },
    {
      kind: "advocateName",
      label: "Lawyer Wise List",
      verified: true,
      notes: "Type part of the name without spaces.",
      fields: [
        // BAROWALIA appears in the 02-12-2026 list.
        { input: "advocateName", label: "Lawyer name", default: "BAROWALIA", required: true },
      ],
      steps: hpSearch("lawwise", "advocateName"),
    },
  ],
};
