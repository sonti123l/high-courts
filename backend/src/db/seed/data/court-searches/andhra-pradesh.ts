import type { InputKey, Step } from "@highcourts/shared";
import type { CourtSearchSeed } from "../../types.js";

/** Daily cause list → pick date → pick search type → value + image CAPTCHA. */
const apSearch = (button: string, inputSelector: string, input: InputKey): Step[] => [
  { action: "click", selector: 'button:has-text("DAILY CAUSE LIST")', navigates: true },
  { action: "date", selector: "#listdate", format: "DD-MM-YYYY", mode: "select" },
  { action: "click", selector: `button:has-text("${button}")`, navigates: true },
  { action: "fill", selector: inputSelector, input },
  { action: "captcha", image: "#capImg", input: "#captcha", mode: "manual" },
  { action: "submit", selector: "input.btn_submit", navigates: true },
];

export const andhraPradesh: CourtSearchSeed = {
  courtName: "andhra pradesh high court",
  notes:
    "Case / advocate searches have an image CAPTCHA: type it in the browser window that opens. Only the last few list dates are offered.",
  searches: [
    {
      kind: "entire",
      label: "Entire Cause List (PDF)",
      verified: true,
      notes:
        "The latest published entire cause list (the site does not offer it by date). Older dates: https://digi-apply.aphc.ap.gov.in/archives/entire_causelist.php",
      fields: [],
      steps: [],
      result: { tables: false, links: 'a[href$="/upload/apclist.pdf"]' },
    },
    {
      kind: "caseNumber",
      label: "Daily Cause List · Case Wise",
      verified: true,
      fields: [
        {
          input: "caseNumber",
          label: "Case no",
          placeholder: "e.g. WP/12345/2025 (letters, numbers, / only)",
          required: true,
        },
      ],
      steps: apSearch("CASE WISE", "#cvalue", "caseNumber"),
    },
    {
      kind: "advocateName",
      label: "Daily Cause List · Advocate Wise",
      verified: true,
      fields: [{ input: "advocateName", label: "Advocate name", required: true }],
      steps: apSearch("ADVOCATE WISE", "#svalue", "advocateName"),
    },
    {
      kind: "advocateCode",
      label: "Daily Cause List · Advocate Code Wise",
      verified: true,
      fields: [{ input: "advocateCode", label: "Advocate code", required: true }],
      steps: apSearch("ADVOCATE CODE WISE", "#advcd", "advocateCode"),
    },
  ],
};
