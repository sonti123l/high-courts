import { Hono } from "hono";
import { cacheCourtData } from "../../shared/http/cache-control.js";
import { requireAdmin } from "../../shared/http/require-admin.js";
import { idParam, validate } from "../../shared/http/validate.js";
import { createBench, listBenchesQuery, updateBench } from "./benches.schemas.js";
import { createBenchRow, deleteBench, getBench, listBenches, updateBenchRow } from "./benches.service.js";

/** /api/benches — each court's eCourts bench URLs (what used to be in .env). */
export const benchesRoutes = new Hono()
  .use("*", cacheCourtData)
  .get("/", validate("query", listBenchesQuery), async (c) => c.json(await listBenches(c.req.valid("query"))))
  .get("/:id", validate("param", idParam), async (c) => c.json(await getBench(c.req.valid("param").id)))
  .post("/", requireAdmin, validate("json", createBench), async (c) =>
    c.json(await createBenchRow(c.req.valid("json")), 201),
  )
  .patch("/:id", requireAdmin, validate("param", idParam), validate("json", updateBench), async (c) =>
    c.json(await updateBenchRow(c.req.valid("param").id, c.req.valid("json"))),
  )
  .delete("/:id", requireAdmin, validate("param", idParam), async (c) => {
    await deleteBench(c.req.valid("param").id);
    return c.body(null, 204);
  });
