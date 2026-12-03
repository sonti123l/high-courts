import { Hono } from "hono";
import { getCourtCauseListHandler, getCourtHandler, listCourtsHandler } from "../controllers/courts.controller.js";

export const courtsRoutes = new Hono()
    .get("/", listCourtsHandler)
    .get("/:id", getCourtHandler)
    .get("/:id/cause-list", getCourtCauseListHandler);
