import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import * as schema from "./schema/index.js";

/**
 * One small pool per process. On Vercel every function instance has its own, so keep it at 1
 * and use the provider's pooled connection string (Neon: the "-pooler" host).
 * `prepare: false` keeps it working behind transaction-mode poolers (PgBouncer, Supavisor).
 */
const client = postgres(env.databaseUrl, { max: env.isVercel ? 1 : 10, prepare: false });

export const db = drizzle(client, { schema });

/** Closes the pool so scripts (seed, CLI) can exit. */
export const closeDb = () => client.end();
