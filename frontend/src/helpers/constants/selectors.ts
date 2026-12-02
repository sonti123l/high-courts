/**
 * High Court cause-list automation config.
 *
 * Every court lists the searches its website offers, grouped as:
 *   entire        – the whole cause list for the date (PDFs or the full table)
 *   caseNumber    – one case
 *   advocateName  – one advocate, by name
 *   advocateCode  – one advocate, by enrolment / A.O.R. / advocate code
 *
 * Each search is an ordered list of `steps` that the Playwright runner
 * (open-website.ts) executes, followed by a `result` block that says where the
 * output lands. Selectors were checked against the live sites on 2026-12-02
 * unless `verified` is false.
 *
 * CAPTCHAs: searches behind a CAPTCHA use mode "manual" — the runner fills in
 * everything else and waits for a person to type the code in the browser window.
 *
 * This file is shared by `automation/` and `frontend/` — keep both copies identical.
 */

/** Values the user can supply. The cause-list date is always required. */
export type InputKey =
    | "caseType"
    | "caseNumber"
    | "caseYear"
    | "advocateName"
    | "advocateCode"
    | "bench";

export type AutomationInput = { date: string } & Partial<Record<InputKey, string>>;

export type SearchKind = "entire" | "caseNumber" | "advocateName" | "advocateCode";

export const SEARCH_KIND_LABELS: Record<SearchKind, string> = {
    entire: "Entire cause list",
    caseNumber: "Case number",
    advocateName: "Advocate name",
    advocateCode: "Advocate code",
};

/** How the site expects the date to be written. */
export type DateFormat = "DD-MM-YYYY" | "YYYY-MM-DD" | "DDMMYYYY";

export type Step =
    /** Click something. `navigates: true` waits for the next page to load. */
    | { action: "click"; selector: string; navigates?: boolean }
    /** Type a user value into a text box. */
    | { action: "fill"; selector: string; input: InputKey }
    /** Choose a dropdown option, either a fixed value or a user value. */
    | { action: "select"; selector: string; value?: string; input?: InputKey; by?: "value" | "label"; navigates?: boolean }
    /** Type into an autocomplete box and pick the first suggestion. */
    | { action: "autocomplete"; selector: string; input: InputKey; option: string }
    /**
     * Set the cause-list date.
     *  - fill:      plain text / <input type="date">
     *  - select:    a <select> whose option values are dates
     *  - jquery-ui: a jQuery UI datepicker (fires the site's onSelect handler)
     *  - bootstrap: a bootstrap-datepicker dropdown (clicks the day like a person)
     */
    | { action: "date"; selector: string; format: DateFormat; mode: "fill" | "select" | "jquery-ui" | "bootstrap" }
    /**
     * CAPTCHA.
     *  - manual: wait for a person to type it in the visible browser window
     *  - ocr:    the project's original tesseract reader (Madras case search only)
     */
    | { action: "captcha"; image: string; input: string; mode: "ocr" | "manual"; expectedPattern?: string }
    /** Final click that produces the result. `popup: true` = result opens in a new tab. */
    | { action: "submit"; selector: string; navigates?: boolean; popup?: boolean };

export interface CourtField {
    input: InputKey;
    label: string;
    default?: string;
    placeholder?: string;
    required?: boolean;
}

export interface ResultConfig {
    /** Element that contains the results (default: whole page). */
    scope?: string;
    /** Wait for this selector before reading results. */
    waitFor?: string;
    /**
     * Links to return (default: PDF links inside scope).
     * `{DD}`, `{MM}`, `{YYYY}` are replaced with the requested date.
     */
    links?: string;
    /** Set false when the page's tables are layout, not data (results are links). */
    tables?: boolean;
    /** "Next page" link to follow until it disappears, so paginated results are complete. */
    nextPage?: string;
    maxPages?: number;
}

export interface CourtSearch {
    kind: SearchKind;
    /** What the site calls this search. */
    label: string;
    /** False when the site could not be reached to check the selectors. */
    verified: boolean;
    notes?: string;
    /** User inputs (besides the date) that the steps use. */
    fields: CourtField[];
    steps: Step[];
    result?: ResultConfig;
}

export interface CourtSelectorConfig {
    id: number;
    court_name: string;
    court_cause_list_link: string;
    notes?: string;
    searches: CourtSearch[];
}

/** Reads VITE_<key> in the frontend (Vite) and <key> in Node (dotenv). */
function env(key: string): string | undefined {
    const viteEnv = (import.meta as any).env as Record<string, string> | undefined;
    const nodeEnv = typeof process !== "undefined" ? process.env : undefined;
    return viteEnv?.[`VITE_${key}`] || nodeEnv?.[key] || nodeEnv?.[`VITE_${key}`] || undefined;
}

const url = (key: string, fallback: string) =>
    env(`${key}_HIGH_COURT_CAUSE_LIST_API_URL`) || fallback;

/* ---------------------------------------------------------------- Madras */

/** Madras has six search tabs, each its own form with its own CAPTCHA and an id="submit" button. */
const madrasTab = (
    tab: number,
    form: string,
    captcha: string,
    middle: Step[],
    captchaMode: "ocr" | "manual" = "manual"
): Step[] => [
    { action: "click", selector: `a[href="#resp-tab${tab}"]` },
    { action: "date", selector: `#cause_list_dt${tab}`, format: "DD-MM-YYYY", mode: "jquery-ui" },
    ...middle,
    { action: "captcha", image: `#${captcha}_captcha_img`, input: `#${captcha}_captcha`, mode: captchaMode, expectedPattern: "^\\d{6}$" },
    { action: "submit", selector: `#${form} #submit`, navigates: true },
];

/* ------------------------------------------------------- Andhra Pradesh */

/** Daily cause list → pick date → pick search type → value + image CAPTCHA. */
const apSearch = (button: string, inputSelector: string, input: InputKey): Step[] => [
    { action: "click", selector: 'button:has-text("DAILY CAUSE LIST")', navigates: true },
    { action: "date", selector: "#listdate", format: "DD-MM-YYYY", mode: "select" },
    { action: "click", selector: `button:has-text("${button}")`, navigates: true },
    { action: "fill", selector: inputSelector, input },
    { action: "captcha", image: "#capImg", input: "#captcha", mode: "manual" },
    { action: "submit", selector: "input.btn_submit", navigates: true },
];

/* ------------------------------------------------------------- Telangana */

/** Daily List → pick date → open a search page. */
const tsOpen = (page: string): Step[] => [
    { action: "click", selector: 'a[href="/causelist/showDailyCauseList"]', navigates: true },
    { action: "date", selector: "#inputState", format: "DD-MM-YYYY", mode: "select" },
    { action: "click", selector: `a[href="/causelist/${page}"]`, navigates: true },
];

/* ---------------------------------------------------------- Chhattisgarh */

/** Daily list → pick date → NEXT → search tabs page. */
const cgOpen: Step[] = [
    { action: "click", selector: 'label[for="dailylist"]' },
    { action: "date", selector: "#ct_date", format: "YYYY-MM-DD", mode: "select" },
    { action: "click", selector: 'form[name="clistform"] button[type="submit"]', navigates: true },
];

/* ---------------------------------------------------------- Himachal Pradesh */

/** Pick the date on netbd.php and press GO (the Daily list is selected by default). */
const hpOpen: Step[] = [
    { action: "date", selector: 'select[name="m_causedt"]', format: "DD-MM-YYYY", mode: "select" },
    { action: "click", selector: 'input[value="GO"]', navigates: true },
];

/** Case / lawyer search: open the search page, type the text, result opens in a new tab. */
const hpSearch = (kind: "casewise" | "lawwise", input: InputKey): Step[] => [
    ...hpOpen,
    { action: "click", selector: `input[onclick*="${kind}"]`, navigates: true },
    { action: "fill", selector: 'input[name="m_crtno"]', input },
    { action: "submit", selector: 'input[value="Submit"]', popup: true },
];

export const selectors: CourtSelectorConfig[] = [
    // {
    //     id: 1,
    //     court_name: "madras high court",
    //     court_cause_list_link: url("MADRAS", "https://hcmadras.tn.gov.in/cause_list_mhc.php"),
    //     notes: "Principal Seat. Every Madras search has a 6-digit image CAPTCHA. The site has no CAPTCHA-free full list.",
    //     searches: [
    //         {
    //             kind: "caseNumber",
    //             label: "Case No Search",
    //             verified: true,
    //             notes: "Uses the project's original OCR CAPTCHA reader.",
    //             fields: [
    //                 { input: "caseType", label: "Case type (as listed)", default: "WA_WRIT APPEAL", required: true },
    //                 { input: "caseNumber", label: "Case no", default: "3148", required: true },
    //                 { input: "caseYear", label: "Case year", default: "2026", required: true },
    //             ],
    //             steps: madrasTab(5, "cause_list_case", "caseno", [
    //                 { action: "select", selector: "#case_type", input: "caseType", by: "label" },
    //                 { action: "fill", selector: "#case_no", input: "caseNumber" },
    //                 { action: "fill", selector: "#case_year", input: "caseYear" },
    //             ], "ocr"),
    //         },
    //         {
    //             kind: "advocateName",
    //             label: "Advocate Name Search",
    //             verified: true,
    //             notes: "Type the CAPTCHA in the browser window that opens.",
    //             fields: [{ input: "advocateName", label: "Advocate name", required: true }],
    //             steps: madrasTab(4, "cause_list_adv_name", "advname", [
    //                 { action: "fill", selector: "#adv_name", input: "advocateName" },
    //             ]),
    //         },
    //         {
    //             kind: "advocateCode",
    //             label: "A.O.R. No Search",
    //             verified: true,
    //             notes: "Type the CAPTCHA in the browser window that opens.",
    //             fields: [{ input: "advocateCode", label: "Enrollment Id (A.O.R. No)", required: true }],
    //             steps: madrasTab(3, "cause_list_advcd", "aorno", [
    //                 { action: "fill", selector: "#enroll_id", input: "advocateCode" },
    //             ]),
    //         },
    //     ],
    // },

    {
        id: 2,
        court_name: "kerala high court",
        court_cause_list_link: url("KERALA", "https://hckinfo.keralacourts.in/digicourt/Casedetailssearch/Advocatesearch"),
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
    },

    {
        id: 3,
        court_name: "karnataka high court",
        court_cause_list_link: url("KARNATAKA", "https://karnatakajudiciary.kar.nic.in/cause_list.php"),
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
    },

    {
        id: 4,
        court_name: "bombay high court",
        court_cause_list_link: url("BOMBAY", "https://bombayhighcourt.gov.in/bhc/causelistFinal"),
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
    },

    // {
    //     id: 5,
    //     court_name: "andhra pradesh high court",
    //     // The .env URL (searchtypeinput.action) only works mid-session; start from the menu.
    //     court_cause_list_link: "https://aphc.gov.in/Hcdbs/search.jsp",
    //     notes: "Case / advocate searches have an image CAPTCHA: type it in the browser window that opens. Only the last few list dates are offered.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Entire Cause List (PDF)",
    //             verified: true,
    //             notes: "The latest published entire cause list (the site does not offer it by date). Older dates: https://digi-apply.aphc.ap.gov.in/archives/entire_causelist.php",
    //             fields: [],
    //             steps: [],
    //             result: { tables: false, links: 'a[href$="/upload/apclist.pdf"]' },
    //         },
    //         {
    //             kind: "caseNumber",
    //             label: "Daily Cause List · Case Wise",
    //             verified: true,
    //             fields: [{ input: "caseNumber", label: "Case no", placeholder: "e.g. WP/12345/2025 (letters, numbers, / only)", required: true }],
    //             steps: apSearch("CASE WISE", "#cvalue", "caseNumber"),
    //         },
    //         {
    //             kind: "advocateName",
    //             label: "Daily Cause List · Advocate Wise",
    //             verified: true,
    //             fields: [{ input: "advocateName", label: "Advocate name", required: true }],
    //             steps: apSearch("ADVOCATE WISE", "#svalue", "advocateName"),
    //         },
    //         {
    //             kind: "advocateCode",
    //             label: "Daily Cause List · Advocate Code Wise",
    //             verified: true,
    //             fields: [{ input: "advocateCode", label: "Advocate code", required: true }],
    //             steps: apSearch("ADVOCATE CODE WISE", "#advcd", "advocateCode"),
    //         },
    //     ],
    // },

    // {
    //     id: 6,
    //     court_name: "telangana high court",
    //     // The .env URL (caseCauseList) shows "Session Expired" unless a date was picked first.
    //     court_cause_list_link: "https://causelist.tshc.gov.in/causelist/cause-list",
    //     notes: "No CAPTCHA. Only the last few list dates are offered.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Daily List · Court Wise",
    //             verified: true,
    //             notes: "The site publishes the full list court by court; pick the court.",
    //             fields: [{ input: "bench", label: "Court", default: "COURT NO. 1", placeholder: "e.g. COURT NO. 1", required: true }],
    //             steps: [
    //                 ...tsOpen("courtCauseList"),
    //                 // Choosing a court submits the form.
    //                 { action: "select", selector: "#court", input: "bench", by: "label", navigates: true },
    //             ],
    //         },
    //         {
    //             kind: "caseNumber",
    //             label: "Daily List · Case Wise",
    //             verified: true,
    //             fields: [
    //                 // WA/1260/2026 was listed in Court No. 1 on 02-12-2026.
    //                 { input: "caseNumber", label: "Case no", default: "WA/1260/2026", placeholder: "e.g. WP/12345/2025 (no spaces)", required: true },
    //             ],
    //             steps: [
    //                 ...tsOpen("caseCauseList"),
    //                 { action: "fill", selector: "#caseNumber", input: "caseNumber" },
    //                 { action: "submit", selector: '#caseNoWiseFormId input[type="submit"]', navigates: true },
    //             ],
    //         },
    //         {
    //             kind: "advocateName",
    //             label: "Daily List · Advocate Name Wise",
    //             verified: true,
    //             fields: [{ input: "advocateName", label: "Advocate name", default: "MOHAMMAD ADNAN", required: true }],
    //             steps: [
    //                 ...tsOpen("advocateCauseList"),
    //                 { action: "fill", selector: "#advocate", input: "advocateName" },
    //                 { action: "submit", selector: '#advocateNameFormId input[type="submit"]', navigates: true },
    //             ],
    //         },
    //         {
    //             kind: "advocateCode",
    //             label: "Daily List · Advocate Code Wise",
    //             verified: true,
    //             fields: [{ input: "advocateCode", label: "Advocate code", required: true }],
    //             steps: [
    //                 ...tsOpen("advocateCodeCauseList"),
    //                 { action: "fill", selector: "#advocateCode", input: "advocateCode" },
    //                 { action: "submit", selector: '#advocateCodeWiseFormId input[type="submit"]', navigates: true },
    //             ],
    //         },
    //     ],
    // },

    {
        id: 7,
        court_name: "delhi high court",
        // The "Online Cause List" (the .env URL) needs a validation code; the court's
        // "PDF Cause List" page lists every published list for a date without one.
        court_cause_list_link: "https://delhihighcourt.nic.in/web/cause-lists/cause-list",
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
    },

    {
        id: 8,
        court_name: "calcutta high court",
        court_cause_list_link: url("CALCUTTA", "https://www.calcuttahighcourt.gov.in/Cause-Lists"),
        notes: "Case / advocate searches are only on the eCourts portal, which has a CAPTCHA.",
        searches: [
            {
                kind: "entire",
                label: "Appellate Side · Daily List (PDF)",
                verified: true,
                notes: "The site sets the PDF link once it confirms the list exists for the date.",
                fields: [],
                steps: [
                    { action: "select", selector: "#cause_list_side", value: "A" },        // A=Appellate, O=Original, J=Jalpaiguri, P=Port Blair
                    { action: "select", selector: "#cause_list_type", value: "D" },        // D=Daily, M=Monthly, S=Supplementary
                    { action: "select", selector: "#cause_list_view_mode", value: ".pdf" },
                    { action: "date", selector: "#old_cause_list_date", format: "DDMMYYYY", mode: "jquery-ui" },
                ],
                result: { waitFor: '#download-button[href$=".pdf"]', links: '#download-button[href$=".pdf"]', tables: false },
            },
        ],
    },

    // {
    //     id: 9,
    //     court_name: "chhattisgarh high court",
    //     court_cause_list_link: url("CHATISGARH", "https://highcourt.cg.gov.in/clists/index.php"),
    //     notes: "No CAPTCHA. Only dates that have a published list can be chosen. No advocate-code search.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Daily List · Entire Causelist",
    //             verified: true,
    //             fields: [],
    //             steps: [
    //                 ...cgOpen,
    //                 { action: "click", selector: "#entire_cl-tab" },
    //                 { action: "submit", selector: "a.search_entire_causelist", popup: true },
    //             ],
    //         },
    //         {
    //             kind: "caseNumber",
    //             label: "Daily List · Case No. Wise",
    //             verified: true,
    //             fields: [
    //                 // TAXC 141/2026 was listed on 02-12-2026 (Chief Justice's court).
    //                 { input: "caseType", label: "Case type", default: "TAXC", placeholder: "e.g. WA, WPC, TAXC", required: true },
    //                 { input: "caseNumber", label: "Case no", default: "141", required: true },
    //                 { input: "caseYear", label: "Case year", default: "2026", required: true },
    //             ],
    //             steps: [
    //                 ...cgOpen,
    //                 { action: "click", selector: "#caseno_wise-tab" },
    //                 { action: "select", selector: "#case_type", input: "caseType" },
    //                 { action: "fill", selector: "#case_num", input: "caseNumber" },
    //                 { action: "fill", selector: "#case_year", input: "caseYear" },
    //                 { action: "submit", selector: "a.case_no_wise_submit", popup: true },
    //             ],
    //         },
    //         {
    //             kind: "advocateName",
    //             label: "Daily List · Lawyer Wise",
    //             verified: true,
    //             fields: [
    //                 // "SHARMA" returned a 279-row list for 02-12-2026.
    //                 { input: "advocateName", label: "Lawyer name", default: "SHARMA", required: true },
    //             ],
    //             steps: [
    //                 ...cgOpen,
    //                 { action: "click", selector: "#lawyer_wise-tab" },
    //                 { action: "fill", selector: "#lawyer_name", input: "advocateName" },
    //                 { action: "submit", selector: "a.lawyer_wise_submit", popup: true },
    //             ],
    //         },
    //     ],
    // },

    // {
    //     id: 10,
    //     court_name: "gauhati high court",
    //     court_cause_list_link: url("GAUHATI", "https://ghconline.gov.in/index.php/consolidated-cause-list/"),
    //     notes: "Case / advocate searches are only on the eCourts portal, which has a CAPTCHA.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Consolidated Cause Lists (PDF)",
    //             verified: true,
    //             notes: "Daily / Supplementary / Lawazima PDFs listed for the date. Only recent dates appear on the page.",
    //             fields: [],
    //             steps: [],
    //             result: { links: 'a[href*="/NewCList/"][href$="-{DD}-{MM}-{YYYY}.pdf"]', tables: false },
    //         },
    //     ],
    // },

    // {
    //     id: 11,
    //     court_name: "allahabad high court",
    //     court_cause_list_link: url("ALLAHABAD", "https://www.allahabadhighcourt.in/apps/status_ccms/index.php/causelist"),
    //     notes: "Court-wise cause list for the Allahabad seat. Only the next few dates are offered. Every search needs the CAPTCHA typed by a person.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Court-wise Cause List",
    //             verified: true,
    //             notes: "Form selectors checked on the live site; the result page could not be checked because it is behind the CAPTCHA.",
    //             fields: [
    //                 { input: "bench", label: "Court", default: "Court No-1", placeholder: "e.g. Court No-CJ, Court No-1", required: true },
    //             ],
    //             steps: [
    //                 { action: "date", selector: "#case_date", format: "DD-MM-YYYY", mode: "select" },
    //                 // The court list loads after the date is chosen.
    //                 { action: "select", selector: "#court_no", input: "bench", by: "label" },
    //                 { action: "captcha", image: "#captcha", input: "#captchacode", mode: "manual" },
    //                 { action: "submit", selector: "#go_btn", navigates: true },
    //             ],
    //         },
    //     ],
    // },

    // {
    //     id: 12,
    //     court_name: "gujarat high court",
    //     court_cause_list_link: url("GUJARAT", "https://gujarathighcourt.nic.in/causelist"),
    //     notes: "The public cause-list page only offers an advocate-code search, behind a CAPTCHA.",
    //     searches: [
    //         {
    //             kind: "advocateCode",
    //             label: "Causelist by Advocate Code",
    //             verified: true,
    //             notes: "Form selectors checked on the live site; the result page could not be checked because it is behind the CAPTCHA.",
    //             fields: [
    //                 { input: "advocateCode", label: "Advocate code", required: true },
    //             ],
    //             steps: [
    //                 { action: "date", selector: "#edit-cdate", format: "DD-MM-YYYY", mode: "select" },
    //                 { action: "fill", selector: "#edit-name", input: "advocateCode" },
    //                 { action: "captcha", image: "#captcha_image", input: "#edit-captcha-response", mode: "manual" },
    //                 { action: "submit", selector: "#edit-submit--2", navigates: true },
    //             ],
    //         },
    //     ],
    // },

    // {
    //     id: 13,
    //     court_name: "himachal pradesh high court",
    //     court_cause_list_link: url("HIMACHAL_PRADESH", "https://highcourt.hp.gov.in/causelist/netbd.php"),
    //     notes: "No CAPTCHA. Daily (main) list for Shimla. Case and lawyer searches are the site's free-text searches.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Entire Cause List (PDF)",
    //             verified: true,
    //             fields: [],
    //             steps: hpOpen,
    //             result: { links: 'a[href*="pdfcauselistaction.php"]', tables: false },
    //         },
    //         {
    //             kind: "caseNumber",
    //             label: "Case No. Wise List",
    //             verified: true,
    //             fields: [
    //                 // CWP-8504 of 2026 was listed on 02-12-2026.
    //                 { input: "caseNumber", label: "Case number", default: "CWP-8504 of 2026", placeholder: "e.g. CWP-8504 of 2026", required: true },
    //             ],
    //             steps: hpSearch("casewise", "caseNumber"),
    //         },
    //         {
    //             kind: "advocateName",
    //             label: "Lawyer Wise List",
    //             verified: true,
    //             notes: "Type part of the name without spaces.",
    //             fields: [
    //                 // BAROWALIA appears in the 02-12-2026 list.
    //                 { input: "advocateName", label: "Lawyer name", default: "BAROWALIA", required: true },
    //             ],
    //             steps: hpSearch("lawwise", "advocateName"),
    //         },
    //     ],
    // },

    // {
    //     id: 14,
    //     court_name: "jammu & kashmir and ladakh high court",
    //     court_cause_list_link: url("JAMMU_AND_KASHMIR", "https://jkhighcourt.nic.in/causelistj.php"),
    //     notes: "No CAPTCHA. Jammu wing PDFs (Srinagar: causelistk.php). No case or advocate search on the site.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Cause Lists (PDF)",
    //             verified: true,
    //             notes: "Daily and supplementary lists for the date, plus the weekly entire list. Only the current week is on the page.",
    //             fields: [],
    //             steps: [],
    //             result: {
    //                 links: 'a[href*="causelist"][href*="{DD}{MM}{YYYY}.pdf"], a[href*="causelist"][href$="entire.pdf"]',
    //                 tables: false,
    //             },
    //         },
    //     ],
    // },

    // {
    //     id: 15,
    //     court_name: "meghalaya high court",
    //     court_cause_list_link: url("MEGHALAYA", "https://meghalayahighcourt.nic.in/causelist"),
    //     notes: "The site asks a small sum as its CAPTCHA, which a person has to answer. Dates up to the next Friday, no Sundays.",
    //     searches: [
    //         {
    //             kind: "entire",
    //             label: "Causelist",
    //             verified: true,
    //             notes: "Form selectors checked on the live site; the result could not be checked because it is behind the CAPTCHA.",
    //             fields: [],
    //             steps: [
    //                 { action: "date", selector: "#edit-cdate", format: "DD-MM-YYYY", mode: "jquery-ui" },
    //                 { action: "captcha", image: "#math-captcha-img", input: "#clranswer", mode: "manual", expectedPattern: "^\\d{1,3}$" },
    //                 // Drupal AJAX submit: results load into the page.
    //                 { action: "submit", selector: "#edit-submit" },
    //             ],
    //         },
    //     ],
    // },
];
