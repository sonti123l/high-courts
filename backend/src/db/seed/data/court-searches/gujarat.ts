import type { CourtSearchSeed } from "../../types.js";

export const gujarat: CourtSearchSeed = {
  courtName: "gujarat high court",
  notes: "The public cause-list page only offers an advocate-code search, behind a CAPTCHA.",
  searches: [
    {
      kind: "advocateCode",
      label: "Causelist by Advocate Code",
      verified: true,
      notes:
        "Form selectors checked on the live site; the result page could not be checked because it is behind the CAPTCHA.",
      fields: [{ input: "advocateCode", label: "Advocate code", required: true }],
      steps: [
        { action: "date", selector: "#edit-cdate", format: "DD-MM-YYYY", mode: "select" },
        { action: "fill", selector: "#edit-name", input: "advocateCode" },
        { action: "captcha", image: "#captcha_image", input: "#edit-captcha-response", mode: "manual" },
        { action: "submit", selector: "#edit-submit--2", navigates: true },
      ],
    },
  ],
};
