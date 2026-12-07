import { Hono } from "hono";
import { clientOf } from "../../shared/http/client-id.js";
import { idParam, validate } from "../../shared/http/validate.js";
import { jobParam, orderPdfQuery, searchQuery } from "./case-status.schemas.js";
import { getCaseTypes, pollSearch, searchCase } from "./case-status.service.js";
import { getOrderPdf } from "./order-pdf.service.js";
import { queueStatus } from "./queue/status.js";

/** Mounted at /api/case-status. Case status by case number, from eCourts (see README.md). */
export const caseStatusRoutes = new Hono()
  /**
   * The case types a bench accepts. They hardly change, so browsers and Vercel's CDN may keep them.
   * The header is set only once they are read: an error must not be kept for an hour.
   */
  .get("/benches/:id/case-types", validate("param", idParam), async (c) => {
    const types = await getCaseTypes(c.req.valid("param").id);
    c.header("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400");
    return c.json(types);
  })
  /** Search by case type, number and year: the case, or a place in line (CaseSearchResponse). */
  .get("/search", validate("query", searchQuery), async (c) => {
    c.header("Cache-Control", "no-store");
    const { refresh, ...query } = c.req.valid("query");
    return c.json(await searchCase(query, { refresh, client: clientOf(c) }));
  })
  /** A search waiting in line: ask every couple of seconds until it is done. */
  .get("/search/jobs/:jobId", validate("param", jobParam), async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(await pollSearch(c.req.valid("param").jobId));
  })
  /** One order's PDF (the pdfPath in the search answer). The same for everyone and never changes. */
  .get("/order-pdf", validate("query", orderPdfQuery), async (c) => {
    const { case: caseParam, ...order } = c.req.valid("query");
    const pdf = await getOrderPdf(caseParam, order, clientOf(c));
    return c.body(pdf as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="order_${order.cino}.pdf"`,
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, immutable",
    });
  })
  /** How the line looks right now: for watching load, not for the app. */
  .get("/queue", async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(await queueStatus());
  });
