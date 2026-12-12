import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { fetchFromCourtSite } from "../court-sites/upstream/index.js";
import type { ProxyRequest } from "../court-sites/upstream/types.js";
import { courtCaseStatusUrl } from "../courts/courts.service.js";
import { siteOf } from "./index.js";

const REDIRECT = new Set([301, 302, 303, 307, 308]);

/**
 * PDFs a court's page opens by posting a form (Andhra Pradesh's orders): their address carries the
 * form's fields, which are posted to it the same way.
 */
const POSTED = new Set([
  "digi-courts.aphc.ap.gov.in/csis_ap/sdcorderpdf.action",
  "digi-courts.aphc.ap.gov.in/csis_ap/sdceorderpdf.action",
]);

/** The request for a PDF: a GET, or the form post the court's page sends for it. */
function pdfRequest(target: URL): { url: URL; req: ProxyRequest } {
  if (!POSTED.has(target.host + target.pathname))
    return { url: target, req: { method: "GET", headers: new Headers() } };
  const body = new TextEncoder().encode(target.searchParams.toString());
  return {
    url: new URL(target.origin + target.pathname),
    req: {
      method: "POST",
      headers: new Headers({ "content-type": "application/x-www-form-urlencoded" }),
      body: body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer,
    },
  };
}
const MAX_REDIRECTS = 3;
/** A UTF-8 byte-order mark, and white space. */
const BEFORE_PDF = new Set([0xef, 0xbb, 0xbf, 0x09, 0x0a, 0x0d, 0x20]);

/** Which PDF: its address on the site, or the reader's key for one the site links with an expiring address. */
export type SitePdfRef = { url: string } | { file: string };

/**
 * A PDF (a cause list, an order) from a bench's own court site, or from its court's case-status
 * site (the documents a court-site case search links). Only those hosts are fetched, so the route
 * cannot be used to fetch anything else.
 */
export async function sitePdf(benchId: number, ref: SitePdfRef): Promise<Uint8Array> {
  const row = await getBench(benchId);
  let url: string;
  if ("url" in ref) url = ref.url;
  else {
    const { site, bench } = siteOf(row);
    if (!site.fileUrl) throw new HttpError(404, "This court's site has no such file");
    url = await site.fileUrl(bench, ref.file);
  }
  let target = new URL(url);
  const caseStatusUrl = await courtCaseStatusUrl(row.highCourtId);
  const pages = [row.siteUrl, caseStatusUrl].filter((u): u is string => Boolean(u)).map((u) => new URL(u).hostname);
  const hosts = [...pages, ...(row.site ? (siteOf(row).site.pdfHosts ?? []) : [])];
  if (!hosts.includes(target.hostname)) {
    throw new HttpError(400, "That file is not on this bench's court site");
  }
  const first = pdfRequest(target);
  let res = await fetchFromCourtSite(first.url, first.req);
  // A link that redirects to a signed download on the same site (Bombay's orders) is followed.
  for (let hop = 0; hop < MAX_REDIRECTS && REDIRECT.has(res.status); hop++) {
    const next = new URL(res.headers.get("location") ?? "", target);
    if (!hosts.includes(next.hostname)) break;
    target = next;
    res = await fetchFromCourtSite(target, { method: "GET", headers: new Headers() });
  }
  if (res.status === 404) throw new HttpError(404, "The court's site no longer has this PDF");
  // Some court servers put a byte-order mark or blank lines before "%PDF": strip them so every viewer opens the file.
  let junk = 0;
  while (BEFORE_PDF.has(res.body[junk])) junk++;
  const pdf = res.body.subarray(junk);
  if (res.status !== 200 || new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") {
    throw new HttpError(502, `${target.hostname} did not return the PDF (HTTP ${res.status})`);
  }
  return pdf;
}
