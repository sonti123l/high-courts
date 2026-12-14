import { HttpError } from "../../shared/http/http-error.js";
import { limitedError } from "./answers.js";
import { ageOf, readResult } from "./case-cache.js";
import { parseKey } from "./case-key.js";
import { ecourtsFetcher } from "./case-status.service.js";
import { downloadOrderPdf, type OrderRef } from "./order-pdf.js";
import { enqueue } from "./queue/jobs.js";
import { advance, type CaseFetcher } from "./queue/runner.js";

/** How long an order may wait for a fresh eCourts visit before the visitor is asked to retry. */
const WAIT_MS = 45_000;
const POLL_MS = 1500;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One order's PDF. It is fetched through the eCourts visit that last searched the case; once
 * eCourts has ended that visit, the case is searched again (through the line, like any search)
 * and the PDF fetched through the new visit. The PDF never changes, so the CDN keeps it.
 */
export async function getOrderPdf(
  caseParam: string,
  order: OrderRef,
  client: string,
  fetcher: CaseFetcher = ecourtsFetcher,
): Promise<Uint8Array> {
  const k = parseKey(caseParam);
  const row = k && (await readResult(caseParam));
  if (!k || !row?.session || !row.result) throw new HttpError(404, "Search for the case again to open its orders.");

  const first = await downloadOrderPdf(k, row.session, order).catch(() => undefined);
  if (first?.ok) return first.pdf;
  // A visit from the last minute that cannot serve it: the order is really not there.
  if (first && ageOf(row) < 60_000) throw new HttpError(502, first.message);

  const job = await enqueue(k, row.result.benchId, client);
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const now = await advance(job.id, fetcher);
    if (now?.status === "done") break;
    if (now?.status === "failed") {
      if (now.errorStatus === 429) throw limitedError(undefined);
      throw new HttpError(502, now.errorMessage ?? "eCourts did not answer.");
    }
    if (Date.now() > deadline) throw new HttpError(503, "The search is busy. Please try again in a minute.", 30);
    await sleep(POLL_MS);
  }
  const fresh = await readResult(caseParam);
  const second = fresh?.session ? await downloadOrderPdf(k, fresh.session, order) : undefined;
  if (second?.ok) return second.pdf;
  throw new HttpError(502, second?.message ?? "eCourts did not return the order.");
}
