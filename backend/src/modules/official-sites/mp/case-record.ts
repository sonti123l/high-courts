import type { CaseCell, CasePageSection, CaseRecord, LabelledValue } from "@highcourts/shared";
import { decode, readTable, squash } from "../../case-status/parse/html.js";
import { sitePdfPath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";

/**
 * MP High Court's case page (mphc.gov.in/case-status): a "Details" table of label / value rows,
 * then tabs the page loads on demand (case-status.ts fetches them). Kept as the site shows it:
 * its labels, its tables, its order list.
 */

/** Lines of visible text: each block element (div, p, li, br) on its own line. */
export function blockLines(html: string): string[] {
  return decode(
    html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<\/(div|p|li|tr|h\d)>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map(squash)
    .filter((line) => line && !/^\d+$/.test(line)); // a lone number is a list badge ("1", "2")
}

/** The Details table's rows: label → value cell HTML (rows commented out by the site dropped). */
function detailRows(html: string): { label: string; cell: string }[] {
  const table = html.replace(/<!--[\s\S]*?-->/g, "").match(/<table class="case-details-table"[\s\S]*?<\/table>/)?.[0];
  if (!table) return [];
  return [...table.matchAll(/<td class="label-cell"[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/g)]
    .map(([, label, cell]) => ({ label: squash(decode(label.replace(/<[^>]+>/g, " "))), cell }))
    .filter((row) => row.label);
}

/** A party list cell (Petitioner(s), Respondent(s)): one item per party, its lines kept. */
const partyItems = (cell: string) =>
  cell
    .split(/<div class="d-flex align-items-start/)
    .slice(1)
    .map((item) => blockLines(`<div ${item}`))
    .filter((lines) => lines.length);

/** The case's identity, read from the "Case No." row. */
function identity(rows: { label: string; cell: string }[]) {
  const text = blockLines(rows.find((r) => /^case no/i.test(r.label))?.cell ?? "").join(" ");
  return {
    cnr: text.match(/CNR:\s*([A-Z0-9]{16})/)?.[1] ?? "",
    caseNumber:
      text
        .match(/\(([A-Z.]+)\)\s*(\d+\/\d{4})/)
        ?.slice(1)
        .join(" ") ?? text.split(" Registered")[0],
  };
}

/** One loaded tab as sections: its tables as the site heads them, its order list as a table of links. */
export function tabSections(bench: SiteBenchRef, title: string, html: string): CasePageSection[] {
  const clean = html.replace(/<!--[\s\S]*?-->/g, "");
  const links = [...clean.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].filter(([, href]) =>
    /\/order\/download\//.test(href),
  );
  if (links.length) {
    const rows: CaseCell[][] = links.map(([, href, inner]) => {
      const [date = "", kind = "", view = "View"] = blockLines(inner.replace(/<\/span>/g, "</span>\n"));
      return [{ text: date }, { text: kind }, { text: view, pdfPath: sitePdfPath(bench, href) }];
    });
    return [{ kind: "table", title, headers: ["Date", "Judgement / Order", ""], rows }];
  }
  return [...clean.matchAll(/<table[\s\S]*?<\/table>/g)]
    .map(([table]) => readTable(table))
    .filter((t) => t.headers.length && t.rows.some((row) => row.length > 1))
    .map((t) => ({
      kind: "table" as const,
      title,
      headers: t.headers,
      rows: t.rows.map((row) => row.map((cell) => ({ text: blockLines(cell).join("\n") }))),
    }));
}

export function mpCaseRecord(bench: SiteBenchRef, page: string, tabs: CasePageSection[]): CaseRecord {
  const rows = detailRows(page);
  const fields: LabelledValue[] = [];
  const parties: CasePageSection[] = [];
  for (const { label, cell } of rows) {
    const items = /\(s\)$/i.test(label) && cell.includes("d-flex align-items-start") ? partyItems(cell) : [];
    if (items.length) parties.push({ kind: "list", title: label, items });
    else fields.push({ label, value: blockLines(cell).join("\n") });
  }
  const { cnr, caseNumber } = identity(rows);
  const first = (section?: CasePageSection) => (section?.kind === "list" ? (section.items[0]?.[0] ?? "") : "");
  const petitioner = first(parties.find((p) => /^petitioner/i.test(p.title)));
  const respondent = first(parties.find((p) => /^respondent/i.test(p.title)));
  return {
    cnr,
    caseNumber,
    title: respondent ? `${petitioner} Vs ${respondent}` : petitioner,
    benchName: `High Court of Madhya Pradesh, ${bench.name}`,
    sections: [{ kind: "fields", title: "Details", fields }, ...parties, ...tabs],
  };
}
