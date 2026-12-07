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
  /** Vercel Cron sends it as a Bearer token on scheduled calls (vercel.json "crons"). */
  CRON_SECRET: optional(z.string().min(16, "use at least 16 characters")),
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
  isVercel: Boolean(process.env.VERCEL),
};
