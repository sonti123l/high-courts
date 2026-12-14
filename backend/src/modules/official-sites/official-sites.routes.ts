import { Hono } from "hono";
import { z } from "zod";
import { limitDocuments } from "../../shared/http/limit-visitor.js";
import { httpUrl, id, validate } from "../../shared/http/validate.js";
import { PDF_CACHE_CONTROL } from "../cause-lists/freshness.js";
import { siteList } from "./site-list.js";
import { sitePdf } from "./site-pdf.js";

/** A reader's key for a list or file: no slashes, nothing to escape. */
const key = z.string().regex(/^[A-Za-z0-9.,-]{1,80}$/);

/** GET /api/official-sites/pdf — a PDF from a bench's own court site, by address (sitePdfPath) or key (siteFilePath). */
const pdfQuery = z
  .object({ bench: id, url: httpUrl.optional(), file: key.optional() })
  .refine((q) => Boolean(q.url) !== Boolean(q.file), "give either url or file");

/** GET /api/official-sites/list — a list the site gives as data, as a page (siteListPath). */
const listQuery = z.object({ bench: id, list: key });

/** The list page is ours, but it is served from the API's origin: no scripts, nothing loaded. */
const LIST_PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

/** Rows read live from the site, which revises them during the day: kept briefly. */
const LIST_CACHE_CONTROL = "public, max-age=600, s-maxage=600";

/** Mounted at /api/official-sites. */
export const officialSitesRoutes = new Hono()
  .get("/pdf", limitDocuments, validate("query", pdfQuery), async (c) => {
    const { bench, url, file } = c.req.valid("query");
    const pdf = await sitePdf(bench, url ? { url } : { file: file as string });
    const name =
      (url
        ? new URL(url).pathname
            .split("/")
            .filter((part) => part.endsWith(".pdf"))
            .pop()
        : `${file}.pdf`) ?? "document.pdf";
    return c.body(pdf as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/pdf",
      "Cache-Control": PDF_CACHE_CONTROL,
      "Content-Disposition": `inline; filename="${name.replace(/[^\w.-]+/g, "_")}"`,
    });
  })
  .get("/list", limitDocuments, validate("query", listQuery), async (c) => {
    const { bench, list } = c.req.valid("query");
    return c.body(await siteList(bench, list), 200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": LIST_CACHE_CONTROL,
      "Content-Security-Policy": LIST_PAGE_CSP,
    });
  });
