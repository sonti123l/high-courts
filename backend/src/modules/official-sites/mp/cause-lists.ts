import type { CauseListEntry } from "@highcourts/shared";
import { HttpError } from "../../../shared/http/http-error.js";
import type { ListDocument } from "../list-page.js";
import { siteListPath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";
import {
  clean,
  coramCodes,
  coramNames,
  MP_LISTS,
  type MpList,
  type MpListRow,
  mpJudgeRows,
  mpListRows,
} from "./cause-list-data.js";

/**
 * MP High Court cause lists as entries: one per coram and list kind, as the site's page draws
 * them. Opening one renders that coram's table (mpListPage), asked for by its first judge's code.
 * An entry's list key: "<head><kind>.<DD-MM-YYYY>.<judge codes, '-' between>", e.g. "MD.07-12-2026.1-154".
 */
const branchOf = (bench: SiteBenchRef) => String(Number(bench.siteCode ?? "1"));
const ymdOf = (date: string) => date.split("-").reverse().join("-");
const court = (row: MpListRow) => Number(row.jcourt) || 9999;

interface Coram {
  list: MpList;
  codes: string;
  rows: MpListRow[];
}

export async function mpCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const branch = branchOf(bench);
  const answers = await Promise.allSettled(MP_LISTS.map((list) => mpListRows(branch, list, ymdOf(date))));
  const failed = answers.findIndex((a, i) => a.status === "rejected" && MP_LISTS[i]?.required);
  if (failed >= 0) throw (answers[failed] as PromiseRejectedResult).reason;

  const corams: Coram[] = [];
  answers.forEach((answer, i) => {
    const list = MP_LISTS[i];
    if (answer.status !== "fulfilled" || !list) return;
    const byCodes = new Map<string, Coram>();
    for (const row of answer.value) {
      const codes = coramCodes(row);
      const coram = byCodes.get(codes) ?? { list, codes, rows: [] };
      coram.rows.push(row);
      byCodes.set(codes, coram);
    }
    // Court hall order within a list kind.
    corams.push(...[...byCodes.values()].sort((a, b) => court(a.rows[0] as MpListRow) - court(b.rows[0] as MpListRow)));
  });

  return corams.map(({ list, codes, rows }, i) => {
    const first = rows[0] as MpListRow;
    const hall = court(first) === 9999 ? "" : ` · Court ${first.jcourt}`;
    return {
      srNo: String(i + 1),
      bench: coramNames(first, branch).join(", "),
      listType: `${list.label}${hall} · ${rows.length} ${rows.length === 1 ? "case" : "cases"}`,
      date,
      pdfPath: siteListPath(bench, `${list.head}${list.kind}.${date}.${codes.replaceAll(",", "-")}`),
    };
  });
}

/** "M"/"F"/…: one coram's list for the day, as a page. */
export async function mpListPage(bench: SiteBenchRef, key: string): Promise<ListDocument> {
  const [, head, kind, date, codes] = key.match(/^([MFLS])([SDF])\.(\d{2}-\d{2}-\d{4})\.(\d+(?:-\d+)*)$/) ?? [];
  const list = MP_LISTS.find((l) => l.head === head && l.kind === kind);
  if (!list || !date || !codes) throw new HttpError(400, "Unknown MP cause list");
  const branch = branchOf(bench);
  const wanted = codes.replaceAll("-", ",");
  const rows = (await mpJudgeRows(branch, list, ymdOf(date), codes.split("-")[0] as string)).filter(
    (row) => coramCodes(row) === wanted,
  );
  if (!rows.length) throw new HttpError(404, "This list is no longer on the MP High Court site");

  const groups: ListDocument["groups"] = [];
  for (const row of rows) {
    const heading = clean(row.stagename);
    if (!groups.length || groups.at(-1)?.heading !== heading) groups.push({ heading, rows: [] });
    const remarks = [
      clean(row.cat_desc) && `Category: ${clean(row.cat_desc)}`,
      clean(row.br_remark) && `Remark: ${clean(row.br_remark)}`,
    ];
    groups
      .at(-1)
      ?.rows.push([
        clean(row.display_no),
        [`${row.type}/${row.no}/${row.year2}`, clean(row.wptype) && `(${clean(row.wptype)})`].filter(Boolean).join(" "),
        `${clean(row.pet_name) || "-"}\nVS\n${clean(row.res_name) || "-"}`,
        `${clean(row.pet_adv) || "-"}\n${clean(row.res_adv) || "-"}`,
        remarks.filter(Boolean).join("\n"),
      ]);
  }
  const first = rows[0] as MpListRow;
  return {
    title: coramNames(first, branch),
    lines: [court(first) === 9999 ? "" : `Court No. ${first.jcourt}`, `${list.label} · ${bench.name} · ${date}`].filter(
      Boolean,
    ),
    headers: ["CL.No.", "Case No.", "Petitioner / Respondent", "Advocates (Pet. / Res.)", "Category / Remark"],
    groups,
    source: "mphc.gov.in/causelist",
  };
}
