import { asc, eq } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../../db/client.js";
import { type BenchRow, benches } from "../../db/schema/index.js";
import { notFound } from "../../shared/http/http-error.js";
import type { createBench, updateBench } from "./benches.schemas.js";

const order = [asc(benches.highCourtId), asc(benches.position), asc(benches.id)];

export function listBenches(filter: { highCourtId?: number } = {}): Promise<BenchRow[]> {
  const query = db.select().from(benches);
  const filtered = filter.highCourtId ? query.where(eq(benches.highCourtId, filter.highCourtId)) : query;
  return filtered.orderBy(...order);
}

export async function getBench(id: number): Promise<BenchRow> {
  const [row] = await db.select().from(benches).where(eq(benches.id, id));
  if (!row) throw notFound(`Bench ${id}`);
  return row;
}

export async function createBenchRow(input: z.infer<typeof createBench>): Promise<BenchRow> {
  const [row] = await db.insert(benches).values(input).returning();
  return row;
}

export async function updateBenchRow(id: number, input: z.infer<typeof updateBench>): Promise<BenchRow> {
  const [row] = await db.update(benches).set(input).where(eq(benches.id, id)).returning();
  if (!row) throw notFound(`Bench ${id}`);
  return row;
}

export async function deleteBench(id: number): Promise<void> {
  const deleted = await db.delete(benches).where(eq(benches.id, id)).returning({ id: benches.id });
  if (deleted.length === 0) throw notFound(`Bench ${id}`);
}
