import type { CourtSearchSeed } from "../../types.js";

export const gauhati: CourtSearchSeed = {
  courtName: "gauhati high court",
  notes: "Case / advocate searches are only on the eCourts portal, which has a CAPTCHA.",
  searches: [
    {
      kind: "entire",
      label: "Consolidated Cause Lists (PDF)",
      verified: true,
      notes: "Daily / Supplementary / Lawazima PDFs listed for the date. Only recent dates appear on the page.",
      fields: [],
      steps: [],
      result: { links: 'a[href*="/NewCList/"][href$="-{DD}-{MM}-{YYYY}.pdf"]', tables: false },
    },
  ],
};
