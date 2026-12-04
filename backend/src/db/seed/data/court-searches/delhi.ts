import type { CourtSearchSeed } from "../../types.js";

export const delhi: CourtSearchSeed = {
  courtName: "delhi high court",
  notes: "The site has no public case-number or advocate cause-list search (only via advocate login).",
  searches: [
    {
      kind: "entire",
      label: "PDF Cause Lists",
      verified: true,
      notes: "Every cause list, supplementary list and notice published for the date (all result pages).",
      fields: [],
      steps: [
        { action: "date", selector: "#edit-field-date-value-1", format: "YYYY-MM-DD", mode: "fill" },
        { action: "submit", selector: "#edit-submit-duplicate-of-cause-list", navigates: true },
      ],
      result: { tables: false, links: 'table a[href$=".pdf" i]', nextPage: 'a[rel="next"]' },
    },
  ],
};
