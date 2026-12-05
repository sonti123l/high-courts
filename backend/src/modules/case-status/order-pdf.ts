import type { EcourtsBenchCodes } from "../benches/ecourts-url.js";
import { EcourtsSession } from "./ecourts-session.js";

/**
 * eCourts serves an order's PDF only inside the visit (cookies) whose search opened the case,
 * and ends idle visits after a while. The link itself (file name, case, CNR) never changes.
 */

/** What eCourts' order link (display_pdf.php?…) identifies an order by. */
export interface OrderRef {
  filename: string;
  caseno: string;
  cCode: string;
  cino: string;
}

/** eCourts' order link → its parts, or undefined if it is not one. */
export function readOrderLink(href: string): OrderRef | undefined {
  if (!/display_pdf\.php\?/i.test(href)) return undefined;
  const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));
  const [filename, caseno, cCode, cino] = ["filename", "caseno", "cCode", "cino"].map((k) => params.get(k) ?? "");
  return filename && cino ? { filename, caseno, cCode, cino } : undefined;
}

export type OrderPdf = { ok: true; pdf: Uint8Array } | { ok: false; message: string };

const ORDER_TIMEOUT_MS = 120_000;

export async function downloadOrderPdf(bench: EcourtsBenchCodes, cookies: string, order: OrderRef): Promise<OrderPdf> {
  const query = new URLSearchParams({ ...order, appFlag: "", state_code: bench.state });
  const res = await new EcourtsSession(bench, cookies).request(
    `cases/display_pdf.php?${query}`,
    undefined,
    ORDER_TIMEOUT_MS,
  );
  if (!(res.headers.get("content-type") ?? "").includes("pdf")) {
    const reason = (await res.text())
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    return { ok: false, message: reason || "eCourts did not return the order" };
  }
  let pdf = new Uint8Array(await res.arrayBuffer());
  // Like its cause lists, eCourts may put a UTF-8 byte-order mark before "%PDF".
  if (pdf[0] === 0xef && pdf[1] === 0xbb && pdf[2] === 0xbf) pdf = pdf.subarray(3);
  return { ok: true, pdf };
}
