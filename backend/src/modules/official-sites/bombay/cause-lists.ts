import type { CauseListEntry } from "@highcourts/shared";
import { HttpError } from "../../../shared/http/http-error.js";
import { fetchFromCourtSite } from "../../court-sites/upstream/index.js";
import { getPage, textOf } from "../http.js";
import { siteFilePath } from "../site-paths.js";
import type { SiteBenchRef } from "../types.js";

/**
 * Bombay High Court's "PDF Cause List" (bombayhighcourt.gov.in/bhc/causelistFinal) posts its form
 * (Laravel: the page's _token, form_secret and chkpassphrase) with a date (m_causedt, DD-MM-YYYY)
 * to causelist/get-data, which answers { status, page }: a table of the Mumbai benches, one row a
 * coram, with columns Daily, Weekly, Production, Chamber and Entire cause list. Its bench choice is
 * switched off on the site, so this covers the Principal Seat only.
 *
 * The PDF links are signed and expire in about half an hour, so an entry holds "<date>.<row>.<column>"
 * and the link is asked for again when the list is opened (bombayFileUrl).
 */
const DATA = "https://bombayhighcourt.gov.in/bhc/causelist/get-data";

interface Cell {
  coram: string;
  column: string;
  kind: string;
  url: string;
}

/**
 * The site keeps one form session per visitor (our cookie jar), so two reads at once spoil each
 * other's form token (HTTP 419). Reads run one at a time, and the Appellate and Original Side
 * benches, which ask for the same table, share one read.
 */
let queue: Promise<unknown> = Promise.resolve();
const reading = new Map<string, Promise<Cell[][]>>();

function listTable(bench: SiteBenchRef, date: string): Promise<Cell[][]> {
  const pending = reading.get(date);
  if (pending) return pending;
  const read = queue.then(() => readTable(bench, date));
  queue = read.catch(() => undefined);
  reading.set(date, read);
  void read.finally(() => reading.delete(date)).catch(() => undefined);
  return read;
}

async function readTable(bench: SiteBenchRef, date: string): Promise<Cell[][]> {
  const page = await getPage(bench.siteUrl);
  const form = page.slice(page.indexOf('class="pdfcauselist_form"'));
  const field = (name: string) => form.match(new RegExp(`name="${name}" value="([^"]*)"`))?.[1] ?? "";
  const token = field("_token");
  if (!token) throw new Error("The Bombay High Court cause-list page has changed (no form token found)");
  const body = new URLSearchParams({
    _token: token,
    form_secret: field("form_secret"),
    chkpassphrase: field("chkpassphrase"),
    m_juris: "B",
    m_causedt: date,
  });
  const res = await fetchFromCourtSite(new URL(DATA), {
    method: "POST",
    headers: new Headers({
      "content-type": "application/x-www-form-urlencoded",
      "x-requested-with": "XMLHttpRequest",
      accept: "application/json",
      "x-csrf-token": token,
    }),
    body: new TextEncoder().encode(body.toString()).buffer as ArrayBuffer,
  });
  if (res.status !== 200) throw new Error(`bombayhighcourt.gov.in answered HTTP ${res.status}`);
  const answer = JSON.parse(new TextDecoder().decode(res.body)) as { status?: boolean; page?: string };
  if (!answer.status) return [];
  const rows = [...(answer.page ?? "").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, r]) => r as string);
  const headings = [...(rows[0] ?? "").matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(([, h]) => textOf(h as string));
  return rows.slice(1).map((row) => {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, c]) => c as string);
    const coram = textOf((cells[0] ?? "").replace(/<br\s*\/?>/gi, ", ")).replace(/\s*\n\s*/g, ", ");
    return cells.slice(1).flatMap((cell, i) => {
      const url = cell.match(/href="([^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
      const kind = textOf(cell);
      return url ? [{ coram, column: headings[i + 1] ?? "Cause list", kind, url }] : [];
    });
  });
}

export async function bombayCauseLists(bench: SiteBenchRef, date: string): Promise<CauseListEntry[]> {
  const table = await listTable(bench, date);
  return table
    .flatMap((row, r) =>
      row.map((cell, c) => ({
        srNo: "",
        bench: cell.coram,
        listType: cell.kind && cell.kind !== "View" ? `${cell.column} · ${cell.kind}` : cell.column,
        date,
        pdfPath: siteFilePath(bench, `${date}.${r}.${c}`),
      })),
    )
    .map((entry, i) => ({ ...entry, srNo: String(i + 1) }));
}

/** The current (signed) address of the list an entry's key names. */
export async function bombayFileUrl(bench: SiteBenchRef, file: string): Promise<string> {
  const [, date, r, c] = file.match(/^(\d{2}-\d{2}-\d{4})\.(\d+)\.(\d+)$/) ?? [];
  if (!date) throw new HttpError(400, "Unknown Bombay cause list");
  const cell = (await listTable(bench, date))[Number(r)]?.[Number(c)];
  if (!cell) throw new HttpError(404, "This list is no longer on the Bombay High Court site");
  return cell.url;
}
