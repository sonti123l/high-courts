import type { CourtSearchSeed } from "../../types.js";

export const kerala: CourtSearchSeed = {
  courtName: "kerala high court",
  notes: "The Kerala site blocks repeated automated visits for a while; only the advocate search could be checked.",
  searches: [
    {
      kind: "advocateName",
      label: "Advocate Search",
      verified: true,
      notes: "The advocate must be picked from the site's suggestion list; the first match is used.",
      fields: [
        { input: "advocateName", label: "Advocate name", placeholder: "Start of name, e.g. ABBY JOHN", required: true },
      ],
      steps: [
        { action: "date", selector: "#from_date", format: "YYYY-MM-DD", mode: "fill" },
        { action: "autocomplete", selector: "#advocate_name", input: "advocateName", option: ".ui-autocomplete li" },
        { action: "submit", selector: 'button[onclick^="Casebyadv"]' },
      ],
      result: { scope: "#result", waitFor: "#result:not(:has(#preloader))" },
    },
  ],
};
