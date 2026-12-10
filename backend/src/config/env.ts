import "dotenv/config";
import { z } from "zod";

/**
 * Every setting the backend reads, checked once at startup. A missing or malformed value
 * stops the server with a clear message instead of failing later on first use.
 * Court data (URLs, benches) is NOT configuration: it lives in the database.
 */
/** `KEY=` with nothing after it means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional());

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),
  /** Comma-separated origins allowed by CORS. A trailing slash is ignored. */
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),
  /** Bearer token for write endpoints. Unset = writes are refused. */
  ADMIN_API_KEY: optional(z.string().min(16, "use at least 16 characters")),
  /** Sent as a Bearer token on scheduled calls: Vercel Cron (vercel.json) and .github/workflows/warm-up.yml. */
  CRON_SECRET: optional(z.string().min(16, "use at least 16 characters")),
  /**
   * Off Vercel only: how many proxies of ours stand in front of this server and add the caller to
   * x-forwarded-for (0 none, 1 a load balancer, 2 CloudFront + a load balancer). See client-id.ts.
   */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment (backend/.env or the host's settings):\n${problems}`);
}

export const env = {
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  frontendOrigins: parsed.data.FRONTEND_ORIGIN.split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  adminApiKey: parsed.data.ADMIN_API_KEY,
  cronSecret: parsed.data.CRON_SECRET,
  trustedProxyHops: parsed.data.TRUSTED_PROXY_HOPS,
  isVercel: Boolean(process.env.VERCEL),
};
