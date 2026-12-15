import { Hono } from "hono";
import { clientOf } from "../../shared/http/client-id.js";
import { limitDocuments, limitVisitor } from "../../shared/http/limit-visitor.js";
import { requireAdmin } from "../../shared/http/require-admin.js";
import { idParam, validate } from "../../shared/http/validate.js";
import { caseTypesQuery, jobParam, orderPdfQuery, searchQuery } from "./case-status.schemas.js";
import { getCaseTypes, getCourtCaptcha, pollSearch, searchCase } from "./case-status.service.js";
import { getOrderPdf } from "./order-pdf.service.js";
import { queueStatus } from "./queue/status.js";

/** New searches, and court CAPTCHAs, per visitor. Asking how a search is doing is not counted. */
const limitSearches = limitVisitor(60);
const limitCaptchas = limitVisitor(60);

/** Mounted at /api/case-status. Case status by case number, from eCourts (see README.md). */
export const caseStatusRoutes = new Hono()
  /**
   * The case types a bench accepts. They hardly change, so browsers and Vercel's CDN may keep them.
   * The header is set only once they are read: an error must not be kept for an hour.
   */
  .get("/benches/:id/case-types", validate("param", idParam), validate("query", caseTypesQuery), async (c) => {
    const types = await getCaseTypes(c.req.valid("param").id, c.req.valid("query").source);
    // eCourts' types standing in for a court site that did not answer: kept briefly, to try the site again soon.
    // Browsers keep the list only minutes, so a court moved to its own site shows up soon.
    const keep = types.courtSiteDown ? "max-age=60, s-maxage=300" : "max-age=300, s-maxage=86400";
    c.header("Cache-Control", `public, ${keep}, stale-while-revalidate=86400`);
    return c.json(types);
  })
  /** The court site's CAPTCHA for one search (benches searched there first). Never kept: each is used once. */
  .get("/benches/:id/court-captcha", limitCaptchas, validate("param", idParam), async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(await getCourtCaptcha(c.req.valid("param").id));
  })
  /** Search by case type, number and year: the case, or a place in line (CaseSearchResponse). */
  .get("/search", limitSearches, validate("query", searchQuery), async (c) => {
    c.header("Cache-Control", "no-store");
    const { refresh, visit, captcha, source, typeName, ...query } = c.req.valid("query");
    return c.json(await searchCase(query, { refresh, client: clientOf(c), visitId: visit, captcha, source, typeName }));
  })
  /** A search waiting in line: ask every couple of seconds until it is done. */
  .get("/search/jobs/:jobId", validate("param", jobParam), async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(await pollSearch(c.req.valid("param").jobId));
  })
  /** One order's PDF (the pdfPath in the search answer). The same for everyone and never changes. */
  .get("/order-pdf", limitDocuments, validate("query", orderPdfQuery), async (c) => {
    const { case: caseParam, ...order } = c.req.valid("query");
    const pdf = await getOrderPdf(caseParam, order, clientOf(c));
    return c.body(pdf as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="order_${order.cino}.pdf"`,
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, immutable",
    });
  })
  /** How the line looks right now: for watching load, not for the app (needs the admin key). */
  .get("/queue", requireAdmin, async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(await queueStatus());
  });
