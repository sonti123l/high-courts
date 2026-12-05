import { fetchFromCourtSite } from "../../court-sites/upstream/index.js";

/**
 * MP High Court's cause list (mphc.gov.in/causelist) has no PDFs: its page asks
 * /causelist-by-judge for the rows of one list kind and draws them as tables, one per coram.
 * judgeID=0 gives every judge; a judge's code gives the rows of the corams that judge heads.
 */
const URL_BASE = "https://mphc.gov.in/causelist-by-judge";
/**
 * The all-judges single-bench list is 5 MB and the site takes up to a minute to build it (its own
 * page waits as long). Asking judge by judge is no way round: the site allows about 60 requests
 * a minute from one address, and the API's address is shared by every user.
 */
const TIMEOUT_MS = 75_000;

/** One listed case (only the fields used here). Text values come with "\'" for an apostrophe. */
export interface MpListRow {
  jname: string;
  jname2: string;
  jname3: string;
  jname4: string;
  jname5: string;
  jud1: string;
  jud2: string;
  jud3: string;
  jud4: string;
  jud5: string;
  jcourt: string | number;
  display_no: string;
  subhead: string;
  stagename: string;
  type: string;
  no: string;
  year2: string;
  wptype?: string | null;
  pet_name?: string | null;
  res_name?: string | null;
  pet_adv?: string | null;
  res_adv?: string | null;
  br_remark?: string | null;
  cat_desc?: string | null;
}

/** A list kind as the page's radio buttons choose it: main head (M, F, L, S) and bench (S, D, F). */
export interface MpList {
  head: string;
  kind: string;
  label: string;
  /** Without it the bench's day is not worth showing: a failure fails the whole read. */
  required?: boolean;
}

export const MP_LISTS: MpList[] = [
  { head: "M", kind: "S", label: "Motion hearing · Single bench", required: true },
  { head: "M", kind: "D", label: "Motion hearing · Division bench", required: true },
  { head: "M", kind: "F", label: "Motion hearing · Full bench" },
  { head: "F", kind: "S", label: "Final hearing · Single bench" },
  { head: "F", kind: "D", label: "Final hearing · Division bench" },
  { head: "F", kind: "F", label: "Final hearing · Full bench" },
  // The Lok Adalat list is the same whichever bench is chosen: asked for once.
  { head: "L", kind: "S", label: "Lok Adalat" },
  { head: "S", kind: "S", label: "Mediation · Single bench" },
  { head: "S", kind: "D", label: "Mediation · Division bench" },
  { head: "S", kind: "F", label: "Mediation · Full bench" },
];

/** Heads the site writes in place of a judge's name for its registrars' lists (by judge code). */
const REGISTRARS: Record<string, string> = {
  "550": "PRINCIPAL REGISTRAR (J)",
  "511": "REGISTRAR (I&L)",
  "500": "REGISTRAR (J-II)",
  "527": "REGISTRAR/SECRETARY, HIGH COURT LEGAL SERVICES",
};

export const clean = (value: string | null | undefined) =>
  (value ?? "").replace(/\\'/g, "'").replace(/\s+/g, " ").trim();

/** The coram's judge codes, in the site's order: "108" or "1,154". */
export const coramCodes = (row: MpListRow) =>
  [row.jud1, row.jud2, row.jud3, row.jud4, row.jud5].filter((code) => code && code !== "0").join(",");

/** The coram's names ("45 - HON'BLE SHRI JUSTICE …" → "HON'BLE SHRI JUSTICE …"). */
export function coramNames(row: MpListRow, branch: string): string[] {
  const names = [row.jname, row.jname2, row.jname3, row.jname4, row.jname5]
    .map((name) => clean(name).replace(/^\d*\s*-\s*/, ""))
    .filter(Boolean);
  if (names.length) return names;
  if (row.jud1 === "514") return [branch === "1" ? "REGISTRAR (J-I)" : "PRINCIPAL REGISTRAR (J)"];
  return [REGISTRARS[row.jud1] ?? `Judge code ${row.jud1}`];
}

/** The rows of one list kind for a date (YYYY-MM-DD) at a branch (1 Jabalpur, 2 Indore, 3 Gwalior). */
export const mpListRows = (branch: string, list: MpList, ymd: string) => mpJudgeRows(branch, list, ymd, "0");

/** The rows of one list kind for the corams one judge heads ("0": every judge). */
export async function mpJudgeRows(branch: string, list: MpList, ymd: string, judgeId: string): Promise<MpListRow[]> {
  const params = new URLSearchParams({
    _token: "",
    branch,
    judgeID: judgeId,
    date: ymd,
    mainHead: list.head,
    bench: list.kind,
  });
  // The final-hearing list is asked for by date range.
  if (list.head === "F") params.set("from_date", ymd), params.set("to_date", ymd);
  const res = await fetchFromCourtSite(new URL(`${URL_BASE}?${params}`), {
    method: "GET",
    headers: new Headers({ "x-requested-with": "XMLHttpRequest", accept: "application/json" }),
    timeoutMs: TIMEOUT_MS,
  });
  if (res.status !== 200) throw new Error(`mphc.gov.in answered HTTP ${res.status}`);
  const answer = JSON.parse(new TextDecoder().decode(res.body)) as { success?: boolean; data?: MpListRow[] };
  if (!answer.success) throw new Error("mphc.gov.in did not give the cause list");
  return answer.data ?? [];
}
