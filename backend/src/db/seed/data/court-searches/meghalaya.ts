import type { CourtSearchSeed } from "../../types.js";

export const meghalaya: CourtSearchSeed = {
  courtName: "meghalaya high court",
  notes:
    "The site asks a small sum as its CAPTCHA, which a person has to answer. Dates up to the next Friday, no Sundays.",
  searches: [
    {
      kind: "entire",
      label: "Causelist",
      verified: true,
      notes:
        "Form selectors checked on the live site; the result could not be checked because it is behind the CAPTCHA.",
      fields: [],
      steps: [
        { action: "date", selector: "#edit-cdate", format: "DD-MM-YYYY", mode: "jquery-ui" },
        {
          action: "captcha",
          image: "#math-captcha-img",
          input: "#clranswer",
          mode: "manual",
          expectedPattern: "^\\d{1,3}$",
        },
        // Drupal AJAX submit: results load into the page.
        { action: "submit", selector: "#edit-submit" },
      ],
    },
  ],
};
