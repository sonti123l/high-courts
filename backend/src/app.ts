import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "./config/env.js";
import { db } from "./db/client.js";
import { benchesRoutes } from "./modules/benches/benches.routes.js";
import { caseStatusRoutes } from "./modules/case-status/case-status.routes.js";
import { causeListsRoutes } from "./modules/cause-lists/cause-lists.routes.js";
import { courtSearchesRoutes } from "./modules/court-searches/court-searches.routes.js";
import { courtSitesRoutes } from "./modules/court-sites/court-sites.routes.js";
import { redirectStrayMirrorRequests } from "./modules/court-sites/mirror-redirect.js";
import { courtsRoutes } from "./modules/courts/courts.routes.js";
import { officialSitesRoutes } from "./modules/official-sites/official-sites.routes.js";
import { errorHandler, notFoundHandler } from "./shared/http/error-handler.js";

/** Every route of the API. Each module owns its routes, validation and data access. */
export const app = new Hono()
  .use("*", logger())
  .use("/api/*", cors({ origin: env.frontendOrigins }))
  .use("*", redirectStrayMirrorRequests)
  .get("/", (c) => c.json({ name: "High Court cause-list API", health: "/api/health" }))
  .get("/api/health", async (c) => {
    try {
      await db.execute(sql`select 1`);
      return c.json({ status: "ok", database: "ok" });
    } catch {
      return c.json({ status: "degraded", database: "unreachable" }, 503);
    }
  })
  .route("/api/courts", courtsRoutes)
  .route("/api/benches", benchesRoutes)
  .route("/api/court-searches", courtSearchesRoutes)
  .route("/api/case-status", caseStatusRoutes)
  .route("/api/official-sites", officialSitesRoutes)
  .route("/api", causeListsRoutes)
  .route("/api", courtSitesRoutes)
  .onError(errorHandler)
  .notFound(notFoundHandler);

// Vercel's Hono preset uses src/app.ts as the entry point and needs the app as the default export.
export default app;
