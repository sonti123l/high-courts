import type { CourtSearchSeed } from "../../types.js";

export const karnataka: CourtSearchSeed = {
  courtName: "karnataka high court",
  notes: "Site times out from outside India; these selectors could not be checked.",
  searches: [
    {
      kind: "advocateName",
      label: "Advocate Name",
      verified: false,
      fields: [
        { input: "bench", label: "Bench (option text)" },
        { input: "advocateName", label: "Advocate name", required: true },
      ],
      steps: [
        { action: "date", selector: "#afromDt", format: "DD-MM-YYYY", mode: "fill" },
        { action: "select", selector: "#adv_bench", input: "bench", by: "label" },
        { action: "fill", selector: "#advName", input: "advocateName" },
        { action: "submit", selector: "#getData" },
      ],
    },
  ],
};
