import { HttpError } from "../../shared/http/http-error.js";
import { getBench } from "../benches/benches.service.js";
import { fetchFromCourtSite } from "../court-sites/upstream/index.js";
import { siteOf } from "./index.js";

/**
 * A PDF (a cause list, an order) from a bench's own court site. Only that court's host is fetched, so the
 * route cannot be used to fetch anything else.
 */
export async function sitePdf(benchId: number, url: string): Promise<Uint8Array> {
  const { bench } = siteOf(await getBench(benchId));
  const target = new URL(url);
  if (target.hostname !== new URL(bench.siteUrl).hostname) {
    throw new HttpError(400, "That file is not on this bench's court site");
  }
  const res = await fetchFromCourtSite(target, { method: "GET", headers: new Headers() });
  if (res.status === 404) throw new HttpError(404, "The court's site no longer has this PDF");
  let pdf = res.body;
  // Some court servers put a UTF-8 byte-order mark before "%PDF": strip it so every viewer opens the file.
  if (pdf[0] === 0xef && pdf[1] === 0xbb && pdf[2] === 0xbf) pdf = pdf.subarray(3);
  if (res.status !== 200 || new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") {
    throw new HttpError(502, `${target.hostname} did not return the PDF (HTTP ${res.status})`);
  }
  return pdf;
}
