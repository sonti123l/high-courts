import { fetchFromCourtSite } from "../../court-sites/upstream/index.js";
import { findQuickList, parseQuickDownload } from "./quick-download.parser.js";

/**
 * Gets one list's PDF from a court's Quick Download page (format: quick-download.parser.ts):
 * post the date as the page's form does, find the list, open its `?path=`. Goes through the
 * court-site fetcher, which knows how to reach each court's server (TLS repair, cookies).
 *
 * Returns undefined when the court does not have it either: no list on the page matches
 * eCourts' judges and list type, or the court answers 404 ("PDF file not found.", seen for
 * lists eCourts names but nobody uploaded).
 */
export async function quickDownloadPdf(
  pageUrl: string,
  date: string,
  judges: string,
  listType: string,
): Promise<Uint8Array | undefined> {
  const [day, month, year] = date.split("-").map(Number);
  const page = new URL(pageUrl);
  const form = new URLSearchParams({ day: String(day), month: String(month), year: String(year) });
  const answer = await fetchFromCourtSite(page, {
    method: "POST",
    headers: new Headers({ "content-type": "application/x-www-form-urlencoded" }),
    body: new TextEncoder().encode(form.toString()).buffer as ArrayBuffer,
  });
  if (answer.status !== 200) throw new Error(`${page.hostname} answered HTTP ${answer.status}`);
  const list = findQuickList(parseQuickDownload(new TextDecoder().decode(answer.body)), judges, listType);
  if (!list) return undefined;

  const pdfUrl = new URL(page);
  pdfUrl.search = new URLSearchParams({ path: list.pdfPath }).toString();
  const res = await fetchFromCourtSite(pdfUrl, { method: "GET", headers: new Headers() });
  if (res.status === 404) return undefined;
  if (res.status !== 200 || !startsWithPdf(res.body)) {
    throw new Error(`${page.hostname} did not return the PDF (HTTP ${res.status})`);
  }
  return res.body;
}

/** "%PDF" within the first bytes (some servers put a byte-order mark or a newline before it). */
function startsWithPdf(body: Uint8Array): boolean {
  return new TextDecoder().decode(body.subarray(0, 16)).includes("%PDF");
}
