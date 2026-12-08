import { squash } from "../../case-status/parse/html.js";
import { blockLines } from "../mp/case-record.js";

/**
 * Himachal Pradesh's case answer made plain for html-case.ts: the buttons that open its pop-ups
 * (Listing Dates, Orders, …) go, each pop-up's table taking its button's name as its heading,
 * and the party table (petitioners | respondents side by side) becomes one row per side.
 */
export function tidyCasePage(html: string): { html: string; petitioner: string; respondent: string } {
  const names = new Map<string, string>();
  for (const [, target, text] of html.matchAll(/data-target="#(\w+)"[^>]*>([^<]*)</g)) {
    names.set(target, squash(text).replace(/\s*\(\d+\)$/, ""));
  }
  let out = html
    .replace(/<table[^>]*class="buttonns"[\s\S]*?<\/table>/g, "")
    .replace(
      /<div id="(\w+)" class="modal">([\s\S]*?)<span class="close">&times;<\/span>/g,
      (_, id, between) => `<div id="${id}">${between}<p>${names.get(id) ?? ""}</p>`,
    );
  let petitioner = "";
  let respondent = "";
  out = out.replace(/<table[^>]*id="party_detail"[\s\S]*?<\/table>/, (table) => {
    const cells = [...table.matchAll(/<td style="text-align:left;">([\s\S]*?)<\/td>/g)].map(([, c]) => c);
    const lines = (cell = "") => blockLines(cell.replace(/<br\s*\/?>/gi, "\n"));
    const first = (cell = "") => squash(lines(cell)[0]?.replace(/^Name:\s*/i, "") ?? "");
    petitioner = first(cells[0]);
    respondent = first(cells[1]);
    const row = (label: string, cell = "") => `<tr><td>${label}</td><td>${lines(cell).join("<br>")}</td></tr>`;
    return `<p>Parties</p><table>${row("Petitioner", cells[0])}${row("Respondent", cells[1])}</table>`;
  });
  return { html: out, petitioner, respondent };
}
