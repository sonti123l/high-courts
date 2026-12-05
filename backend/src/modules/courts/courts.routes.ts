import { Hono } from "hono";
import { cacheCourtData } from "../../shared/http/cache-control.js";
import { requireAdmin } from "../../shared/http/require-admin.js";
import { idParam, validate } from "../../shared/http/validate.js";
import { createCourt, updateCourt } from "./courts.schemas.js";
import { createCourtRow, deleteCourt, getCourt, listCourts, updateCourtRow } from "./courts.service.js";

/** /api/courts — the High Courts and their links. */
export const courtsRoutes = new Hono()
  .use("*", cacheCourtData)
  .get("/", async (c) => c.json(await listCourts()))
  .get("/:id", validate("param", idParam), async (c) => c.json(await getCourt(c.req.valid("param").id)))
  .post("/", requireAdmin, validate("json", createCourt), async (c) =>
    c.json(await createCourtRow(c.req.valid("json")), 201),
  )
  .patch("/:id", requireAdmin, validate("param", idParam), validate("json", updateCourt), async (c) =>
    c.json(await updateCourtRow(c.req.valid("param").id, c.req.valid("json"))),
  )
  .delete("/:id", requireAdmin, validate("param", idParam), async (c) => {
    await deleteCourt(c.req.valid("param").id);
    return c.body(null, 204);
  });
