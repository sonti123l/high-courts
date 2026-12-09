import type { CasePageSection, CaseRecord, CaseType, LabelledValue } from "@highcourts/shared";
import { decode, squash } from "../../case-status/parse/html.js";
import { htmlCaseRecord } from "../html-case.js";
import { blockLines } from "../mp/case-record.js";
import type { CaseQuery, CourtBenchRef, CourtSearch } from "../types.js";
import { SiteVisit } from "../visit.js";

/**
 * Sikkim High Court's case search (hcs.gov.in/hcs/hcourt/hg_case_search), a Drupal form with no
 * CAPTCHA, sent the way its page sends it (Drupal AJAX): the answer fills .resulttable with the
 * matching cases, each linking to its page (/hcs/hgcases/<CNR>), which comes the same way: blocks
 * headed <h3> (Case Details, Bench, Petitioner(s) …) of label | value pairs, and tables.
 */
const SITE = "https://hcs.gov.in/hcs/";
const PAGE = `${SITE}hcourt/hg_case_search`;
/** At most this many matching cases are opened. */
const MAX_CASES = 3;

interface Command {
  command: string;
  selector?: string;
  data?: unknown;
}

/** The HTML the answer's commands put into the page. */
async function ajaxHtml(visit: SiteVisit, url: string, form: Record<string, string>): Promise<string> {
  let commands: Command[];
  try {
    commands = JSON.parse(await visit.postAjax(url, { ...form, _drupal_ajax: "1" })) as Command[];
  } catch {
    throw new Error("The Sikkim High Court site answered something other than a case");
  }
  return commands
    .filter((c) => c.command === "insert" && typeof c.data === "string")
    .map((c) => c.data)
    .join("\n");
}

async function caseTypes(): Promise<CaseType[]> {
  const html = await new SiteVisit().page(PAGE);
  const select = html.match(/<select[^>]*name="casetype"[\s\S]*?<\/select>/)?.[0] ?? "";
  return [...select.matchAll(/<option value="(\d+)"[^>]*>([^<]*)</g)]
    .filter(([, code]) => code !== "0")
    .map(([, code, name]) => ({ code, name: squash(decode(name)) }));
}

const LABEL_VALUE =
  /<div class="col-md-(?:4|6)\s*">([\s\S]*?)<\/div>\s*<div class="col-md-(?:8|6)\s*">([\s\S]*?)<\/div>/g;

/** A case page: each <h3> block becomes its fields and tables. */
function casePage(bench: CourtBenchRef, html: string): CasePageSection[] {
  const sections: CasePageSection[] = [];
  for (const block of html.split(/(?=<h3\b)/i).slice(1)) {
    const title = squash(blockLines(block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? "").join(" "));
    const fields: LabelledValue[] = [...block.matchAll(LABEL_VALUE)]
      .map(([, label, value]) => ({
        label: squash(blockLines(label).join(" ")).replace(/\s*:\s*$/, ""),
        value: blockLines(value).join("\n"),
      }))
      .filter((f) => f.label && f.value);
    if (fields.length) sections.push({ kind: "fields", title, fields });
    // The rest of the block (its tables, and any text not read as fields above).
    const rest = block.replace(/<h3[^>]*>[\s\S]*?<\/h3>/i, "").replace(LABEL_VALUE, "");
    if (blockLines(rest).length) {
      const more = htmlCaseRecord(bench, rest, { base: SITE, benchName: "", caseNumber: "" }).sections;
      sections.push(...more.map((s) => ({ ...s, title: s.title === "Details" ? title : s.title })));
    }
  }
  return sections;
}

async function search(bench: CourtBenchRef, query: CaseQuery): Promise<CaseRecord[]> {
  const visit = new SiteVisit();
  const page = await visit.page(PAGE);
  const build = page.match(/name="form_build_id" value="([^"]+)"/)?.[1];
  if (!build) throw new Error("The Sikkim High Court case-search page has changed (no form found)");
  const list = await ajaxHtml(visit, `${PAGE}?ajax_form=1&_wrapper_format=drupal_ajax`, {
    casetype: query.caseType,
    caseno: query.caseNumber,
    caseyear: query.year,
    form_build_id: build,
    form_id: "ajax_example_form",
    _triggering_element_name: "op",
    _triggering_element_value: "Search",
  });
  const cnrs = [...new Set([...list.matchAll(/href="\/hcs\/hgcases\/([A-Z0-9]+)"/g)].map(([, cnr]) => cnr))];
  if (!cnrs.length) {
    const text = blockLines(list).join(" ");
    if (!text || /no record|not found/i.test(text)) return [];
    throw new Error(`The Sikkim High Court site answered: ${text.slice(0, 120)}`);
  }
  const records: CaseRecord[] = [];
  for (const cnr of cnrs.slice(0, MAX_CASES)) {
    const html = await ajaxHtml(visit, `${SITE}hgcases/${cnr}?_wrapper_format=drupal_ajax`, {});
    const sections = casePage(bench, html);
    const field = (label: RegExp) =>
      sections.flatMap((s) => (s.kind === "fields" ? s.fields : [])).find((f) => label.test(f.label))?.value ?? "";
    const party = (label: RegExp) =>
      squash(
        field(label)
          .replace(/^\s*1\.\s*/, "")
          .split("\n")[0],
      );
    const petitioner = party(/^petitioner/i);
    const respondent = party(/^respondent/i);
    records.push({
      cnr,
      caseNumber: squash(field(/^case number$/i)) || `${query.caseNumber}/${query.year}`,
      title: respondent ? `${petitioner} Vs ${respondent}` : petitioner,
      benchName: "High Court of Sikkim",
      sections,
    });
  }
  return records;
}

export const sikkimCaseSearch: CourtSearch = { caseTypes, search };
