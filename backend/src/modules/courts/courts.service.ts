import type { Court } from "@highcourts/shared";
import { asc, eq } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../../db/client.js";
import { type HighCourtRow, highCourts } from "../../db/schema/index.js";
import { notFound } from "../../shared/http/http-error.js";
import { listBenches } from "../benches/benches.service.js";
import { toCourt } from "./courts.mapper.js";
import type { createCourt, updateCourt } from "./courts.schemas.js";

export async function listCourts(): Promise<Court[]> {
  const [courts, benches] = await Promise.all([
    db.select().from(highCourts).orderBy(asc(highCourts.id)),
    listBenches(),
  ]);
  return courts.map((court) =>
    toCourt(
      court,
      benches.filter((b) => b.highCourtId === court.id),
    ),
  );
}

export async function getCourtRow(id: number): Promise<HighCourtRow> {
  const [court] = await db.select().from(highCourts).where(eq(highCourts.id, id));
  if (!court) throw notFound(`Court ${id}`);
  return court;
}

const caseStatusUrls = new Map<number, { url: string | null; until: number }>();

/** The court's own case-status page (high_courts.case_status_url); kept for a few minutes, as every case search asks. */
export async function courtCaseStatusUrl(id: number): Promise<string | null> {
  const hit = caseStatusUrls.get(id);
  if (hit && hit.until > Date.now()) return hit.url;
  const url = (await getCourtRow(id)).caseStatusUrl;
  caseStatusUrls.set(id, { url, until: Date.now() + 5 * 60_000 });
  return url;
}

export async function getCourt(id: number): Promise<Court> {
  const [court, benches] = await Promise.all([getCourtRow(id), listBenches({ highCourtId: id })]);
  return toCourt(court, benches);
}

export async function createCourtRow(input: z.infer<typeof createCourt>): Promise<HighCourtRow> {
  const [court] = await db.insert(highCourts).values(input).returning();
  return court;
}

export async function updateCourtRow(id: number, input: z.infer<typeof updateCourt>): Promise<HighCourtRow> {
  const [court] = await db.update(highCourts).set(input).where(eq(highCourts.id, id)).returning();
  if (!court) throw notFound(`Court ${id}`);
  return court;
}

/** Also deletes the court's benches and search config (ON DELETE CASCADE). */
export async function deleteCourt(id: number): Promise<void> {
  const deleted = await db.delete(highCourts).where(eq(highCourts.id, id)).returning({ id: highCourts.id });
  if (deleted.length === 0) throw notFound(`Court ${id}`);
}
