import type { CourtSearchSeed } from "../../types.js";

export const calcutta: CourtSearchSeed = {
  courtName: "calcutta high court",
  notes: "Case / advocate searches are only on the eCourts portal, which has a CAPTCHA.",
  searches: [
    {
      kind: "entire",
      label: "Appellate Side · Daily List (PDF)",
      verified: true,
      notes: "The site sets the PDF link once it confirms the list exists for the date.",
      fields: [],
      steps: [
        { action: "select", selector: "#cause_list_side", value: "A" }, // A=Appellate, O=Original, J=Jalpaiguri, P=Port Blair
        { action: "select", selector: "#cause_list_type", value: "D" }, // D=Daily, M=Monthly, S=Supplementary
        { action: "select", selector: "#cause_list_view_mode", value: ".pdf" },
        { action: "date", selector: "#old_cause_list_date", format: "DDMMYYYY", mode: "jquery-ui" },
      ],
      result: { waitFor: '#download-button[href$=".pdf"]', links: '#download-button[href$=".pdf"]', tables: false },
    },
  ],
};
