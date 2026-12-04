import type { CourtSearchSeed } from "../../types.js";

export const jammuAndKashmirAndLadakh: CourtSearchSeed = {
  courtName: "jammu & kashmir and ladakh high court",
  notes: "No CAPTCHA. Jammu wing PDFs (Srinagar: causelistk.php). No case or advocate search on the site.",
  searches: [
    {
      kind: "entire",
      label: "Cause Lists (PDF)",
      verified: true,
      notes:
        "Daily and supplementary lists for the date, plus the weekly entire list. Only the current week is on the page.",
      fields: [],
      steps: [],
      result: {
        links: 'a[href*="causelist"][href*="{DD}{MM}{YYYY}.pdf"], a[href*="causelist"][href$="entire.pdf"]',
        tables: false,
      },
    },
  ],
};
