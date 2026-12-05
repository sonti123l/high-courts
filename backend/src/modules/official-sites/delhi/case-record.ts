import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { textOf } from "../http.js";
import { sitePdfPath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";

/** One case in the search answer (only the fields used here). Several hold HTML. */
export interface DelhiCaseRow {
  /** "<a>W.P.(C)</a> - 1000 / 2024 <br><span>[PENDING]</span> <a href=…>Click here for Orders</a> …" */
  ctype: string;
  /** "PETITIONER<br>VS. <br> RESPONDENT<br>Advocate: NAME" */
  pet: string;
  res: string;
  pet_adv: string;
  res_adv: string;
  /** "NEXT DATE: 15/12/2026 <br> Last Date: 18/08/2026 <br>COURT NO: 13" */
  orderdate: string;
  diary_no?: string;
  diary_yr?: number | string;
}

/** One order in a case's orders table. The link cells hold HTML. */
export interface DelhiOrderRow {
  case_no_order_link: string;
  order_date?: { display?: string };
  orddate?: string;
  corrigendum?: string;
  hindi_order?: string;
  remarks?: string | null;
}

/** The orders table's columns, as the site heads them. */
const ORDER_HEADERS = [
  "S.No.",
  "Case No/Order Link",
  "Date of Order",
  "Corrigendum Link/Corr. Date",
  "Hindi Order",
  "Remarks",
];

const hrefOf = (html: string) => html.match(/href=['"]?([^'"\s>]+)/)?.[1];

function linkCell(bench: SiteBenchRef, html: string | null | undefined): CaseCell {
  const href = html ? hrefOf(html) : undefined;
  return { text: textOf(html ?? ""), ...(href ? { pdfPath: sitePdfPath(bench, href) } : {}) };
}

/** "Label: value" lines (the listing cell) → fields, labels as the site writes them, in title case. */
function labelledLines(html: string): LabelledValue[] {
  return textOf(html)
    .split("\n")
    .map((line) => line.match(/^([^:]+):\s*(.*)$/))
    .filter((m): m is RegExpMatchArray => Boolean(m?.[2]))
    .map(([, label, value]) => ({
      label: label
        .trim()
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      value: value.trim(),
    }));
}

export function delhiCaseRecord(bench: SiteBenchRef, row: DelhiCaseRow, orders: DelhiOrderRow[]): CaseRecord {
  const caseLines = textOf(row.ctype).split("\n");
  const caseNumber = (caseLines[0] ?? "").replace(/\s*-\s*/, " ").replace(/\s*\/\s*/, "/");
  const status = caseLines.find((line) => /^\[.*\]$/.test(line))?.slice(1, -1);
  const petitioner = textOf(row.pet).split("\n")[0] ?? "";
  const respondent = textOf(row.res);
  const fields = (list: [string, string | undefined][]): LabelledValue[] =>
    list.filter((f): f is [string, string] => Boolean(f[1])).map(([label, value]) => ({ label, value }));

  const sections: CasePageSection[] = [
    {
      kind: "fields",
      title: "Case Status",
      fields: fields([
        ["Case", caseNumber],
        ["Status", status],
        ["Diary No", row.diary_no ? `${row.diary_no}/${row.diary_yr ?? ""}`.replace(/\/$/, "") : undefined],
        ...labelledLines(row.orderdate).map((f): [string, string] => [f.label, f.value]),
      ]),
    },
    {
      kind: "fields",
      title: "Parties",
      fields: fields([
        ["Petitioner", petitioner],
        ["Petitioner Advocate", textOf(row.pet_adv)],
        ["Respondent", respondent],
        ["Respondent Advocate", textOf(row.res_adv)],
      ]),
    },
  ];
  if (orders.length) {
    sections.push({
      kind: "table",
      title: "Orders",
      headers: ORDER_HEADERS,
      rows: orders.map((order, i) => [
        { text: String(i + 1) },
        linkCell(bench, order.case_no_order_link),
        { text: order.order_date?.display ?? order.orddate ?? "" },
        linkCell(bench, order.corrigendum),
        linkCell(bench, order.hindi_order),
        { text: textOf(order.remarks ?? "") },
      ]),
    });
  }
  return {
    cnr: "",
    caseNumber,
    title: respondent ? `${petitioner} Vs ${respondent}` : petitioner,
    benchName: "High Court of Delhi",
    sections,
  };
}
