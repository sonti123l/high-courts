import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { jsonRest, jsonText } from "../json-case.js";
import { sitePdfPath } from "../site-paths.js";
import type { CaseQuery, CourtBenchRef } from "../types.js";

/**
 * An Andhra Pradesh High Court case as the court's own "Adv. Case Details" page shows it, built
 * from the same answer that page is built from (getCaseDetails.action): primary details, category,
 * IAs, USRs, connected matters, notices, vakalaths, lower court, prayer, parties, orders and
 * digital orders. Anything else in the answer follows as "More details", so nothing is left out.
 */
type Json = Record<string, unknown>;

export const SITE = "https://digi-courts.aphc.ap.gov.in/csis_ap/";

const t = (v: unknown) => jsonText(v);
const rows = (v: unknown) => (Array.isArray(v) ? (v as Json[]) : []);
/** The site writes "no date" as 01/01/1900 or 01/01/5000. */
const day = (v: unknown) => (/^01\/01\/(1900|5000)$/.test(t(v)) ? "" : t(v));

type Column = [string, (r: Json) => CaseCell | string];

/** A table with the court's columns, leaving out a column that is empty in every row. */
function table(title: string, list: Json[], columns: Column[]): CasePageSection | null {
  if (!list.length) return null;
  const cell = (c: CaseCell | string): CaseCell => (typeof c === "string" ? { text: c } : c);
  const cells = list.map((r) => columns.map(([, get]) => cell(get(r))));
  const used = columns
    .map((_, i) => cells.some((r) => r[i].text))
    .map((u, i) => (u ? i : -1))
    .filter((i) => i >= 0);
  if (!used.length) return null;
  return {
    kind: "table",
    title,
    headers: used.map((i) => columns[i][0]),
    rows: cells.map((r) => used.map((i) => r[i])),
  };
}

/** An order's PDF: the site opens it by posting a form; the API posts the same fields (site-pdf.ts). */
const pdf = (bench: CourtBenchRef, action: string, form: Record<string, string>): CaseCell =>
  // Year (or CNR) and file name name the PDF; the type may be blank.
  form.fname && (form.year || form.cino)
    ? { text: "View", pdfPath: sitePdfPath(bench, `${SITE}${action}?${new URLSearchParams(form)}`) }
    : { text: "" };

function primary(a: Json): LabelledValue[] {
  const list: [string, string][] = [
    ["Main Number", t(a.maincasenum)],
    ["SR Number", t(a.srcasenum)],
    ["Petitioner", t(a.petitioner)],
    ["Respondent", t(a.respondent)],
    ["Petitioner Advocate", t(a.petitioneradv)],
    ["Respondent Advocate", t(a.respondentadv)],
    ["Case Category", t(a.naturecd)],
    ["District", t(a.district)],
    ["Filing Date", day(a.filingdate)],
    ["Registration Date", day(a.registrationdate)],
    ["Stage", t(a.postingstage)],
    ["Listing Date", day(a.nexthdate)],
    ["Case Status", t(a.pdrstatus) || t(a.status)],
    ["Disposal Date", day(a.dispdate)],
    ["Disposal Type", t(a.disptype)],
    ["Purpose", t(a.purname)],
    ["Scrutiny Officer name", t(a.scrutinyofcname)],
    ["Hon'ble Judges", t(a.judname)],
    ["CNR No.", t(a.cino)],
    ["Category", t(a.subject)],
    ["Sub Category", t(a.subject1)],
    ["Sub Sub Category", t(a.subject2)],
  ];
  return list.filter(([, v]) => v).map(([label, value]) => ({ label, value }));
}

/** Keys shown in the sections below. */
const SHOWN = new Set(
  "maincasenum srcasenum petitioner respondent petitioneradv respondentadv naturecd district filingdate registrationdate postingstage nexthdate pdrstatus status dispdate disptype purname scrutinyofcname judname cino subject subject1 subject2 mpdetails iasrdetails usrdetails vakalathdetails1 condetails noticedetails vakalathdetails lcdetails prayer petdetails resdetails orderdetails digiorders error".split(
    " ",
  ),
);

export function andhraCaseRecord(bench: CourtBenchRef, query: CaseQuery, a: Json): CaseRecord {
  const cino = t(a.cino);
  const ias: Json[] = [
    ...rows(a.mpdetails).map((l) => ({
      no: t(l.oldmpcasenum) ? `${t(l.mpcasenum)} (${t(l.oldmpcasenum)})` : t(l.mpcasenum),
      date: day(l.dateofiafiling),
      adv: t(l.advname),
      type: t(l.papertype),
      status: t(l.order),
      prayer: t(l.reliefoffense),
      orderDate: day(l.orderdate),
    })),
    ...rows(a.iasrdetails).map((l) => ({
      no: t(l.iasrnum),
      date: day(l.iasrdate),
      adv: t(l.iasradv),
      type: t(l.iasrtype),
      status: t(l.iasrstatus),
    })),
  ];
  const usr: Column[] = [
    ["USR Number", (l) => t(l.usrnum)],
    ["Advocate Name", (l) => t(l.usradv)],
    ["USR Type", (l) => t(l.usrtype)],
    ["USR Filing Date", (l) => day(l.usrdate)],
    ["Remarks", (l) => t(l.usrremarks)],
  ];
  const party = (no: string, name: string): Column[] => [
    ["No.", (l) => t(l[no])],
    ["Name", (l) => t(l[name])],
    ["Address", (l) => t(l.address)],
  ];
  const prayer = t(a.prayer);
  const sections = [
    { kind: "fields", title: "Primary Details", fields: primary(a) } as CasePageSection,
    table("IA Details", ias, [
      ["IA Number", (l) => t(l.no)],
      ["Filing Date", (l) => t(l.date)],
      ["Advocate Name", (l) => t(l.adv)],
      ["Misc. Paper Type", (l) => t(l.type)],
      ["Status", (l) => t(l.status)],
      ["Prayer", (l) => t(l.prayer)],
      ["Order Date", (l) => t(l.orderDate)],
    ]),
    table("USR Details", [...rows(a.usrdetails), ...rows(a.vakalathdetails1)], usr),
    table("Connected Matters", rows(a.condetails), [["Connected Case Number", (l) => t(l.concasenum)]]),
    table("Notices", rows(a.noticedetails), [
      ["P/R", (l) => t(l.noticetype)],
      ["Notice", (l) => t(l.notice)],
    ]),
    table("Vakalath", rows(a.vakalathdetails), [
      ["Advocate Code", (l) => t(l.advcd)],
      ["Advocate Name", (l) => t(l.advname)],
      ["P/R No.", (l) => t(l.vaktype)],
    ]),
    table("Lower Court Details", rows(a.lcdetails), [
      ["Court Name", (l) => t(l.lccourt)],
      ["District", (l) => t(l.lcdist)],
      ["Lower Court Case No.", (l) => t(l.eanum)],
      ["Hon'ble Judge", (l) => t(l.lcjudge)],
      ["Date of Judgement", (l) => day(l.lcjudgedate)],
    ]),
    prayer ? ({ kind: "text", title: "Prayer", text: prayer } as CasePageSection) : null,
    table("Petitioner(s)", rows(a.petdetails), party("psno", "pname")),
    table("Respondent(s)", rows(a.resdetails), party("rsno", "rname")),
    table("Orders", rows(a.orderdetails), [
      ["Order on", (l) => t(l.caseno)],
      ["Judge Name", (l) => t(l.judgename)],
      ["Date of Orders", (l) => t(l.orderdt)],
      ["Order Type", (l) => t(l.docuname)],
      [
        "Order Details",
        (l) => pdf(bench, "sdcorderpdf.action", { year: cino.slice(12, 16), fname: t(l.orderno), otype: t(l.doctype) }),
      ],
    ]),
    table("Digi Order Details", rows(a.digiorders), [
      ["Order Date", (l) => t(l.odate)],
      ["Order Type", (l) => t(l.otype)],
      ["View", (l) => pdf(bench, "sdceorderpdf.action", { cino, fname: t(l.oname), otype: t(l.otype) })],
    ]),
    ...jsonRest(a, SHOWN, "More details"),
  ].filter((s): s is CasePageSection => s !== null);
  const petitioner = t(a.petitioner).replace(/,\s*$/, "");
  const respondent = t(a.respondent);
  return {
    cnr: cino,
    caseNumber: t(a.maincasenum) || `${query.caseType}/${query.caseNumber}/${query.year}`,
    title: respondent ? `${petitioner} Vs ${respondent}` : petitioner,
    benchName: "High Court of Andhra Pradesh",
    sections,
  };
}
