import { Hono } from "hono";
import { causeListRoutes } from "./cause-list.routes.js";
import { courtsRoutes } from "./courts.routes.js";

/** Everything under /api. */
export const apiRoutes = new Hono()
    .get("/health", (c) => c.json({ status: "ok" }))
    .route("/courts", courtsRoutes)
    .route("/cause-list", causeListRoutes);
