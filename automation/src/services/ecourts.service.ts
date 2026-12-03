import type { BenchParams, CauseListEntry } from "../@types/court.js";

/**
 * eCourts High Court services — the site behind every link in high-courts.ts.
 *
 * Pressing GO on a bench's cause-list page posts the date to highcourt_causelist_qry.php,
 * which answers in plain text:
 *   records separated by "^#", fields by "~":
 *   srNo ~ bench (judges) ~ list type ~ DD-MM-YYYY ~ encrypted filename ~ ...
 * A list's PDF is display_causelist.php?filename=<filename>, and eCourts only serves it
 * to the session (cookie) that ran the query.
 */
const ECOURTS_CASES = "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases";

/** Runs the date query for one bench. Returns the raw answer and the session cookie. */
export async function queryCauseLists(bench: BenchParams, date: string) {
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
        signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`eCourts returned HTTP ${res.status}`);
    const cookie = res.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
    return { text: (await res.text()).replace(/^﻿/, ""), cookie };
}

/** Path on this API that serves one list's PDF. */
export function pdfPath(bench: BenchParams, date: string, filename: string): string {
    const { state, dist, court } = bench;
    return `/api/cause-list/pdf?${new URLSearchParams({ state, dist, court, date, filename })}`;
}

/** Parses the query answer. Throws with eCourts' message when it answers "ERROR...". */
export function parseCauseLists(text: string, bench: BenchParams): CauseListEntry[] {
    if (/^\s*ERROR/i.test(text)) {
        throw new Error(text.replace(/^\s*ERROR\W*/i, "").trim() || "eCourts returned an error");
    }
    return text
        .split("^#")
        .map((record) => record.split("~").map((f) => f.trim()))
        .filter((f) => f.length >= 5 && f[4])
        .map(([srNo, judges, listType, date, filename]) => ({
            srNo,
            bench: judges,
            listType,
            date,
            pdfPath: pdfPath(bench, date, decodeURIComponent(filename)),
        }));
}

export type PdfResult = { ok: true; pdf: Uint8Array } | { ok: false; message: string };

/**
 * Downloads one list's PDF the way the eCourts View link does: run the date query to
 * get a session, then open the file with it. Tries twice because eCourts sometimes
 * drops the connection mid-file.
 */
export async function downloadCauseListPdf(bench: BenchParams, date: string, filename: string): Promise<PdfResult> {
    let message = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { cookie } = await queryCauseLists(bench, date);
            const res = await fetch(`${ECOURTS_CASES}/display_causelist.php?filename=${encodeURIComponent(filename)}`, {
                headers: cookie ? { Cookie: cookie } : {},
                signal: AbortSignal.timeout(120_000),
            });
            if (!res.ok || !(res.headers.get("content-type") ?? "").includes("pdf")) {
                const text = (await res.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
                // eCourts' "not available" is a real answer, not a network hiccup, so don't retry it.
                return { ok: false, message: `eCourts could not open this cause list: ${text || `HTTP ${res.status}`}` };
            }
            let pdf = new Uint8Array(await res.arrayBuffer());
            // eCourts puts a UTF-8 byte-order mark before "%PDF"; strip it so every viewer opens the file.
            if (pdf[0] === 0xef && pdf[1] === 0xbb && pdf[2] === 0xbf) pdf = pdf.subarray(3);
            return { ok: true, pdf };
        } catch (e) {
            message = `Could not reach eCourts: ${e instanceof Error ? e.message : String(e)}`;
        }
    }
    return { ok: false, message };
}
