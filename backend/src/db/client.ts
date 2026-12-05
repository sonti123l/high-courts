import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import * as schema from "./schema/index.js";

/**
 * One small pool per process. On Vercel every function instance has its own, and one instance
 * serves many requests at once (fluid compute), so a pool of 1 would make them queue for the
 * database one by one. 5 per instance stays far below Postgres' 500-connection limit even with
 * dozens of instances; idle connections close after 20 s so instances that wind down let go.
 * `prepare: false` keeps it working behind transaction-mode poolers (PgBouncer, Supavisor).
 */
const client = postgres(env.databaseUrl, {
  max: env.isVercel ? 5 : 10,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
});

export const db = drizzle(client, { schema });

/** Closes the pool so scripts (seed, CLI) can exit. */
export const closeDb = () => client.end();
