import { Hono } from "hono";
import { getCourtCauseListHandler, getCourtHandler, listCourtsHandler } from "../controllers/courts.controller.js";
import { courtSiteHandler } from "../controllers/court-page.controller.js";

export const courtsRoutes = new Hono()
    .get("/", listCourtsHandler)
    .get("/:id", getCourtHandler)
    .get("/:id/cause-list", getCourtCauseListHandler)
    // The court's own display board / roster pages, mirrored so the app can frame them.
    .all("/:id/site/*", courtSiteHandler);
