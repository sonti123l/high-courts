import { Hono } from "hono";
import { cacheCourtData } from "../../shared/http/cache-control.js";
import { requireAdmin } from "../../shared/http/require-admin.js";
import { validate } from "../../shared/http/validate.js";
import { courtIdParam, putCourtSearch as putBody } from "./court-searches.schemas.js";
import { deleteCourtSearch, getCourtSearch, listCourtSearches, putCourtSearch } from "./court-searches.service.js";

/** /api/court-searches — each court's Playwright search config. */
export const courtSearchesRoutes = new Hono()
  .use("*", cacheCourtData)
  .get("/", async (c) => c.json(await listCourtSearches()))
  .get("/:courtId", validate("param", courtIdParam), async (c) =>
    c.json(await getCourtSearch(c.req.valid("param").courtId)),
  )
  .put("/:courtId", requireAdmin, validate("param", courtIdParam), validate("json", putBody), async (c) =>
    c.json(await putCourtSearch(c.req.valid("param").courtId, c.req.valid("json"))),
  )
  .delete("/:courtId", requireAdmin, validate("param", courtIdParam), async (c) => {
    await deleteCourtSearch(c.req.valid("param").courtId);
    return c.body(null, 204);
  });
