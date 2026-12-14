import { Hono } from "hono";
import { HttpError } from "../../shared/http/http-error.js";
import { limitDocuments } from "../../shared/http/limit-visitor.js";
import { requireCron } from "../../shared/http/require-admin.js";
import { idParam, validate } from "../../shared/http/validate.js";
import { cleanUpCaseStatus } from "../case-status/clean-up.js";
import { causeListPdf } from "./cause-list-pdf.js";
import { causeListQuery, pdfQuery, warmUpParam } from "./cause-lists.schemas.js";
import { getCourtCauseList } from "./cause-lists.service.js";
import { causeListCacheControl, PDF_CACHE_CONTROL } from "./freshness.js";
import { warmUpCauseLists } from "./warm-up.js";

/** Mounted at /api. */
export const causeListsRoutes = new Hono()
  /** Every list a court published for a date, per bench. */
  .get(
    "/courts/:id/cause-list",
    limitDocuments,
    validate("param", idParam),
    validate("query", causeListQuery),
    async (c) => {
      const list = await getCourtCauseList(c.req.valid("param").id, c.req.valid("query").date);
      c.header("Cache-Control", causeListCacheControl(list));
      return c.json(list);
    },
  )
  /** One list's PDF (use the pdfPath from the cause-list response): from eCourts, else the court's own site. */
  .get("/cause-list/pdf", limitDocuments, validate("query", pdfQuery), async (c) => {
    const { date, filename, ...bench } = c.req.valid("query");
    const result = await causeListPdf(bench, date, filename);
    if (!result.ok && result.redirect) {
      // eCourts will not serve it: the court's own copy (read live, so kept only briefly).
      c.header("Cache-Control", "public, max-age=600, s-maxage=600");
      return c.redirect(result.redirect, 307);
    }
    if (!result.ok) throw new HttpError(result.unavailable ? 404 : 502, result.message);
    return c.body(result.pdf as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/pdf",
      "Cache-Control": PDF_CACHE_CONTROL,
      "Content-Disposition": `inline; filename="causelist_${bench.state}_${bench.court}_${date}.pdf"`,
    });
  })
  /** The scheduled job: reads every bench's lists for the day before visitors ask, and clears out old searches. */
  .get("/cause-lists/warm-up/:day", requireCron, validate("param", warmUpParam), async (c) => {
    const daysAhead = c.req.valid("param").day === "tomorrow" ? 1 : 0;
    const [report] = await Promise.all([warmUpCauseLists(daysAhead), cleanUpCaseStatus()]);
    c.header("Cache-Control", "no-store");
    return c.json(report);
  });
