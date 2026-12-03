import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { config } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { apiRoutes } from "./routes/index.js";
import { mirrorRedirect } from "./services/court-frame.service.js";

const app = new Hono();

app.use("*", logger());
app.use("/api/*", cors({ origin: config.frontendOrigins }));

// Requests from a framed court page that missed its mirror (root-relative URLs, "../"
// above the site root): send them back in (see services/court-frame.service.ts).
app.use("*", async (c, next) => {
    const u = new URL(c.req.url);
    const to = mirrorRedirect(u.pathname + u.search, c.req.header("referer"));
    return to ? c.redirect(to, 307) : next();
});

app.get("/", (c) => c.json({ name: "High Court cause-list API", docs: "/api/health, /api/courts" }));
app.route("/api", apiRoutes);

app.onError(errorHandler);
app.notFound(notFoundHandler);

// Vercel runs the exported app itself; locally (npm run dev / npm start) we listen on PORT.
export default app;

if (!process.env.VERCEL) {
    const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
        console.log(`API running on http://localhost:${info.port}`);
    });

    server.on("error", (err: NodeJS.ErrnoException) => {
        if (err.code === "EADDRINUSE") {
            console.error(
                `Port ${config.port} is already in use — another copy of the API is probably running.\n` +
                    `Stop it (lsof -ti tcp:${config.port} | xargs kill) or set a different PORT in automation/.env.`
            );
            process.exit(1);
        }
        throw err;
    });
}
