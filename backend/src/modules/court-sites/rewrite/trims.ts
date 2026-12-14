import { keralaRoster } from "./kerala-roster.js";

/** What to leave out of a court site's pages, so that only the display board or roster itself shows. */
export interface Trim {
  /** Selectors of what is not content: the site's name and emblem, menus, side columns, footer. */
  hide: string[];
  /** More styling the page needs once trimmed. */
  css?: string;
  /** Scripts, stylesheets and images not loaded at all, by address. */
  drop?: RegExp;
  /** The page must contain this for the rules to apply: without it they would hide its content too. */
  needs?: RegExp;
  /** Builds the page anew from the court's; null leaves the court's page as it is. */
  rebuild?: (html: string) => string | null;
}

/** The theme of sites hosted on the government's S3WaaS platform. */
const S3WAAS = ["body > :not(main)", "main .page-head", "main .switchViewHead"];

const HP_ROSTER = `body { font: 15px system-ui, sans-serif; margin: 24px }
table { width: 100%; border-collapse: collapse } th, td { border: 1px solid #ddd; padding: 8px }
td img { height: 16px; vertical-align: middle }`;

/** By host. Notes and disclaimers about the board ("there may be a time gap…") are kept. */
export const TRIMS: Record<string, Trim> = {
  "aphc.gov.in": { hide: ["#AutoNumber8"] },
  "displayboard.tshc.gov.in": { hide: ["body > div:first-child:has(> img)", ".footer"] },
  "hcmadras.tn.gov.in": {
    hide: ["#header", "#footer", ".sidebar", "#scrollTopBtn"],
    css: ".container-inner, .main, .main-inner, .content { background: none !important; padding: 0 !important; width: 100% !important; float: none !important }",
  },
  "judiciary.karnataka.gov.in": { hide: ["header.header", "#site-footer", ".breadcrumbs"] },
  "courtview2.allahabadhighcourt.in": { hide: ["#AutoNumber1 h1", "#AutoNumber1 > tbody > tr > td > p:last-of-type"] },
  "www.allahabadhighcourt.in": { hide: [".pre-header", "footer"], css: "body { background-image: none !important }" },
  "bombayhighcourt.gov.in": { hide: [".topbar", ".site-content > header", ".page-title", ".site-content > footer"] },
  // The board's menu leads to each bench's board: only the emblem goes.
  "display.calcuttahighcourt.gov.in": {
    hide: ["#header img", '#navbar li:has(a[href*="/calcuttahighcourt.gov.in"])', "#footer"],
  },
  "www.calcuttahighcourt.gov.in": { hide: ["#header", "#footer"], css: "#noticepage { padding-top: 0 !important }" },
  "highcourt.cg.gov.in": { hide: ["header .logo", "header .header-text", ".sticky-top", ".container-fluid.footer"] },
  "ghcservices.assam.gov.in": { hide: [".main-header .logo img", ".main-header .logo p"] },
  "gujarathighcourt.nic.in": {
    hide: ["#header", "#menu-bar", "#footer", ".sidebar", ".feedbacksimple"],
    css: "#content-column, .content-inner { width: 100% !important; margin: 0 !important; left: 0 !important; right: 0 !important }",
  },
  "highcourt.hp.gov.in": { hide: [".title", "#header", ".footer-dark", ".breadcrumb"] },
  "jkhc.gov.in": { hide: ["header.logo-container", ".note-container p:last-child"] },
  "jkhighcourt.nic.in": {
    hide: [".wrapper > .container > .row > :not(:has(.banner.top))", ".row > .top.white"],
    css: ".banner.top { flex: 0 0 100% !important; max-width: 100% !important; width: 100% !important }",
    needs: /class="[^"]*\bbanner top\b/,
  },
  "jharkhandhighcourt.nic.in": { hide: [], css: "th.dboard_title:first-child { visibility: hidden }" },
  // Its moving parts are put out of view, not hidden: their scripts never finish on something without a size.
  "meghalayahighcourt.nic.in": {
    hide: ["#header", "#footer-wrapper", "#breadcrumb"],
    css: `.mainresize, #banner-top, #sidebar-second, #ban-bottom { position: absolute !important; left: -9999px !important; width: 900px !important }
#content { width: 100% !important; float: none !important } html, body { overflow-x: hidden }`,
  },
  "patnahighcourt.gov.in": {
    hide: [".AccessibilityHeader", ".header", ".headerFull", ".fixedmenu", ".leftPart", ".ddsubmenustyle"],
    css: ".page { width: 100% !important }",
  },
  "hcraj.nic.in": {
    hide: [".pre-header", "body > .header", "#footer", "#bottom", "body > b", ".main .row > .col-md-2"],
    css: ".main .row > .col-md-9 { width: 100% !important; margin-left: 0 !important }",
  },
  "www.hctripura.in": { hide: ["body > table > tbody > tr:first-child"] },
  "ehcr.uk.gov.in": { hide: ["h1.header-text"] },
  "highcourtofuttarakhand.gov.in": { hide: S3WAAS, needs: /<main\b/i },
  "delhihighcourt.nic.in": { hide: ["body header", ".breadcrum-area", "body footer"] },
  "mphc.gov.in": { hide: [".top-bar", ".main-header", ".main-nav", ".sidebar", ".sidebar-overlay", "body > footer"] },
  "new.phhc.gov.in": { hide: [".topbar", "header", "footer"] },
  "highcourtchd.gov.in": {
    hide: ["header.banner", "nav#main", ".row > .col-lg-2", "footer", ".card ~ .row", ".container-fluid > .row + .row"],
    css: ".row > .col-lg-8 { flex: 0 0 100% !important; max-width: 100% !important }",
  },
  // Its "SuSahayak" chat bot is not loaded either.
  "www.sci.gov.in": { hide: S3WAAS, needs: /<main\b/i, drop: /vani-hyd\.nic\.in|vani-chatbot/i },
};

/** Single pages that need their own rules. */
export const PAGE_TRIMS: Record<string, Trim> = {
  "highcourt.kerala.gov.in/": { hide: [], rebuild: keralaRoster },
  // Part of a page, sent without any styling.
  "highcourt.hp.gov.in/rosterboard.html": { hide: [".breadcrumb"], css: HP_ROSTER },
};
