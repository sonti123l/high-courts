import type { CourtSearchSeed } from "../../types.js";

export const bombay: CourtSearchSeed = {
  courtName: "bombay high court",
  notes: "No CAPTCHA. The site has no case-number or advocate-code cause-list search.",
  searches: [
    {
      kind: "entire",
      label: "PDF Causelist",
      verified: true,
      notes: "All PDFs for the date (daily, supplementary, weekly…). Download links expire after a while.",
      fields: [],
      steps: [
        // The site computes a hidden token when the date is picked in its calendar.
        { action: "date", selector: "#demo1", format: "DD-MM-YYYY", mode: "bootstrap" },
        { action: "submit", selector: 'form.pdfcauselist_form button[type="submit"]' },
      ],
      result: {
        scope: ".pdfcauselist_form_data",
        waitFor: ".pdfcauselist_form_data a",
        links: '.pdfcauselist_form_data a[href*="/file/download/"]',
        tables: false,
      },
    },
    {
      kind: "advocateName",
      label: "Advocate Name",
      verified: true,
      fields: [
        // "SHAH" returned 26 result tables for 02-12-2026.
        { input: "advocateName", label: "Advocate name", default: "SHAH", required: true },
      ],
      steps: [
        { action: "click", selector: 'a[data-bs-target="#AdvocateName"]' },
        { action: "fill", selector: "#advocate_Name", input: "advocateName" },
        { action: "date", selector: '#AdvocateName input[name="advocate_date"]', format: "DD-MM-YYYY", mode: "fill" },
        // Submits via AJAX; the site injects the result HTML into .causelist_form_data_adv
        { action: "submit", selector: '#AdvocateName button[type="submit"]' },
      ],
      result: { scope: ".causelist_form_data_adv", waitFor: ".causelist_form_data_adv *" },
    },
  ],
};
