import type { CourtSearchSeed } from "../../types.js";

export const allahabad: CourtSearchSeed = {
  courtName: "allahabad high court",
  notes:
    "Court-wise cause list for the Allahabad seat. Only the next few dates are offered. Every search needs the CAPTCHA typed by a person.",
  searches: [
    {
      kind: "entire",
      label: "Court-wise Cause List",
      verified: true,
      notes:
        "Form selectors checked on the live site; the result page could not be checked because it is behind the CAPTCHA.",
      fields: [
        {
          input: "bench",
          label: "Court",
          default: "Court No-1",
          placeholder: "e.g. Court No-CJ, Court No-1",
          required: true,
        },
      ],
      steps: [
        { action: "date", selector: "#case_date", format: "DD-MM-YYYY", mode: "select" },
        // The court list loads after the date is chosen.
        { action: "select", selector: "#court_no", input: "bench", by: "label" },
        { action: "captcha", image: "#captcha", input: "#captchacode", mode: "manual" },
        { action: "submit", selector: "#go_btn", navigates: true },
      ],
    },
  ],
};
