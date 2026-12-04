import type { Step } from "@highcourts/shared";
import type { CourtSearchSeed } from "../../types.js";

/** Madras has six search tabs, each its own form with its own CAPTCHA and an id="submit" button. */
const madrasTab = (
  tab: number,
  form: string,
  captcha: string,
  middle: Step[],
  captchaMode: "ocr" | "manual" = "manual",
): Step[] => [
  { action: "click", selector: `a[href="#resp-tab${tab}"]` },
  { action: "date", selector: `#cause_list_dt${tab}`, format: "DD-MM-YYYY", mode: "jquery-ui" },
  ...middle,
  {
    action: "captcha",
    image: `#${captcha}_captcha_img`,
    input: `#${captcha}_captcha`,
    mode: captchaMode,
    expectedPattern: "^\\d{6}$",
  },
  { action: "submit", selector: `#${form} #submit`, navigates: true },
];

export const madras: CourtSearchSeed = {
  courtName: "madras high court",
  notes: "Principal Seat. Every Madras search has a 6-digit image CAPTCHA. The site has no CAPTCHA-free full list.",
  searches: [
    {
      kind: "caseNumber",
      label: "Case No Search",
      verified: true,
      notes: "Uses the project's original OCR CAPTCHA reader.",
      fields: [
        { input: "caseType", label: "Case type (as listed)", default: "WA_WRIT APPEAL", required: true },
        { input: "caseNumber", label: "Case no", default: "3148", required: true },
        { input: "caseYear", label: "Case year", default: "2026", required: true },
      ],
      steps: madrasTab(
        5,
        "cause_list_case",
        "caseno",
        [
          { action: "select", selector: "#case_type", input: "caseType", by: "label" },
          { action: "fill", selector: "#case_no", input: "caseNumber" },
          { action: "fill", selector: "#case_year", input: "caseYear" },
        ],
        "ocr",
      ),
    },
    {
      kind: "advocateName",
      label: "Advocate Name Search",
      verified: true,
      notes: "Type the CAPTCHA in the browser window that opens.",
      fields: [{ input: "advocateName", label: "Advocate name", required: true }],
      steps: madrasTab(4, "cause_list_adv_name", "advname", [
        { action: "fill", selector: "#adv_name", input: "advocateName" },
      ]),
    },
    {
      kind: "advocateCode",
      label: "A.O.R. No Search",
      verified: true,
      notes: "Type the CAPTCHA in the browser window that opens.",
      fields: [{ input: "advocateCode", label: "Enrollment Id (A.O.R. No)", required: true }],
      steps: madrasTab(3, "cause_list_advcd", "aorno", [
        { action: "fill", selector: "#enroll_id", input: "advocateCode" },
      ]),
    },
  ],
};
