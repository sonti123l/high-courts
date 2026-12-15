import { CircuitBreaker } from "../../shared/resilience/circuit-breaker.js";
import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { findListByFilename } from "./ecourts.parser.js";

/**
 * Talks to eCourts' High Court services. Pressing GO on a bench's cause-list page posts
 * the date to highcourt_causelist_qry.php. A list's PDF is display_causelist.php?filename=…,
 * and eCourts serves it only to the session (cookie) that ran the query.
 */
const ECOURTS_CASES = "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases";
const QUERY_TIMEOUT_MS = 60_000;
const PDF_TIMEOUT_MS = 120_000;

/** While eCourts is down, benches go straight to their court's site or saved copy instead of each waiting it out. */
const ecourts = new CircuitBreaker({ failures: 5, openMs: 30_000 });

/**
 * Runs the date query for one bench. Returns the raw answer and the session cookie. `timeoutMs`:
 * shorter for a bench whose court's site can answer instead, so its visitor is not kept waiting.
 */
export const queryCauseLists = (bench: EcourtsBenchCodes, date: string, timeoutMs = QUERY_TIMEOUT_MS) =>
  // A query cut short on purpose (its bench has a backup) timing out does not mean eCourts is down.
  ecourts.run(
    "eCourts",
    () => runQuery(bench, date, timeoutMs),
    () => timeoutMs >= QUERY_TIMEOUT_MS,
  );

async function runQuery(bench: EcourtsBenchCodes, date: string, timeoutMs: number) {
  const res = await fetch(`${ECOURTS_CASES}/highcourt_causelist_qry.php`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      action_code: "pulishedCauselist",
      causelist_dt: date,
      state_code: bench.state,
      dist_code: bench.dist,
      court_code: bench.court,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`eCourts returned HTTP ${res.status}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { text: (await res.text()).replace(/^﻿/, ""), cookie };
}

/**
 * `unavailable`: eCourts answered that it has no such PDF (a real answer, seen on eCourts' own
 * site too, e.g. Rajasthan's Jodhpur bench lists files it then cannot open). Otherwise eCourts
 * could not be reached. `list`: the list's judges and type, as eCourts named them (to find it elsewhere).
 */
export type PdfResult =
  | { ok: true; pdf: Uint8Array }
  | {
      ok: false;
      unavailable: boolean;
      message: string;
      list?: { judges: string; listType: string };
      /** The API path of the court's own copy of the list, to send the visitor to (backup-list.ts). */
      redirect?: string;
    };

const htmlToText = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

/**
 * Downloads one list's PDF the way eCourts' View link does: run the date query for a
 * session, then open the file with it. Tries twice: eCourts sometimes drops the connection.
 */
export async function downloadCauseListPdf(
  bench: EcourtsBenchCodes,
  date: string,
  filename: string,
): Promise<PdfResult> {
  let message = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { cookie, text } = await queryCauseLists(bench, date);
      const res = await fetch(`${ECOURTS_CASES}/display_causelist.php?filename=${encodeURIComponent(filename)}`, {
        headers: cookie ? { Cookie: cookie } : {},
        signal: AbortSignal.timeout(PDF_TIMEOUT_MS),
      });
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("pdf")) {
        // "Not available" is a real answer, not a network hiccup: don't retry it.
        const reason = htmlToText(await res.text()) || `HTTP ${res.status}`;
        return {
          ok: false,
          unavailable: true,
          message: `eCourts could not open this cause list: ${reason}`,
          list: findListByFilename(text, filename),
        };
      }
      let pdf = new Uint8Array(await res.arrayBuffer());
      // eCourts puts a UTF-8 byte-order mark before "%PDF": strip it so every viewer opens the file.
      if (pdf[0] === 0xef && pdf[1] === 0xbb && pdf[2] === 0xbf) pdf = pdf.subarray(3);
      return { ok: true, pdf };
    } catch (error) {
      message = `Could not reach eCourts: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  return { ok: false, unavailable: false, message };
}
