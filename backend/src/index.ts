import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config/env.js";

// Vercel runs the exported app itself; locally (pnpm dev / pnpm start) it listens on PORT.
export default app;

if (!env.isVercel) {
  const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
    console.log(`API running on http://localhost:${info.port}`);
  });
  server.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EADDRINUSE") throw error;
    console.error(`Port ${env.port} is already in use. Stop the other server or set PORT in backend/.env.`);
    process.exit(1);
  });
}
