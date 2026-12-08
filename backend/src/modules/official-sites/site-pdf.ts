import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { fetchFromCourtSite } from "../court-sites/upstream/index.js";
import { courtCaseStatusUrl } from "../courts/courts.service.js";
import { siteOf } from "./index.js";

const REDIRECT = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 3;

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
  const hosts = [row.siteUrl, caseStatusUrl].filter((u): u is string => Boolean(u)).map((u) => new URL(u).hostname);
  if (!hosts.includes(target.hostname)) {
    throw new HttpError(400, "That file is not on this bench's court site");
  }
  let res = await fetchFromCourtSite(target, { method: "GET", headers: new Headers() });
  // A link that redirects to a signed download on the same site (Bombay's orders) is followed.
  for (let hop = 0; hop < MAX_REDIRECTS && REDIRECT.has(res.status); hop++) {
    const next = new URL(res.headers.get("location") ?? "", target);
    if (!hosts.includes(next.hostname)) break;
    target = next;
    res = await fetchFromCourtSite(target, { method: "GET", headers: new Headers() });
  }
  if (res.status === 404) throw new HttpError(404, "The court's site no longer has this PDF");
  let pdf = res.body;
  // Some court servers put a UTF-8 byte-order mark before "%PDF": strip it so every viewer opens the file.
  if (pdf[0] === 0xef && pdf[1] === 0xbb && pdf[2] === 0xbf) pdf = pdf.subarray(3);
  if (res.status !== 200 || new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") {
    throw new HttpError(502, `${target.hostname} did not return the PDF (HTTP ${res.status})`);
  }
  return pdf;
}
