/**
 * pnpm db:seed — loads data/ into the database.
 *
 * Safe to run again: courts, benches and search configs are upserted, so a re-run also
 * brings the database back in line with the files (it never deletes rows you added).
 * Refuses a non-local database unless SEED_REMOTE=yes (see db/target.ts).
 */
import { sql } from "drizzle-orm";
import { env } from "../../config/env.js";
import { closeDb, db } from "../client.js";
import { benches, courtSearches, highCourts } from "../schema/index.js";
import { databaseHost, isLocalDatabase } from "../target.js";
import { seedCourtSearches } from "./data/court-searches/index.js";
import { seedCourts } from "./data/high-courts.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function seedHighCourts(tx: Tx) {
  for (const court of seedCourts) {
    const row = {
      id: court.id,
      name: court.name,
      stateCodes: court.stateCodes,
      websiteCauseListUrl: court.websiteCauseListUrl,
      displayBoardUrl: court.displayBoard?.url ?? null,
      displayBoardNote: court.displayBoard?.note ?? null,
      rosterUrl: court.roster?.url ?? null,
      rosterNote: court.roster?.note ?? null,
      caseStatusUrl: court.caseStatusUrl ?? null,
    };
    await tx.insert(highCourts).values(row).onConflictDoUpdate({ target: highCourts.id, set: row });
  }
  // Explicit ids leave the id sequence behind: move it past them so new courts get fresh ids.
  await tx.execute(sql`select setval(pg_get_serial_sequence('high_courts', 'id'), (select max(id) from high_courts))`);
}

async function seedBenches(tx: Tx) {
  const rows = seedCourts.flatMap((court) =>
    court.benches.map((bench, position) => {
      const site = "site" in bench ? bench : bench.backup;
      return {
        highCourtId: court.id,
        name: bench.name,
        ecourtsUrl: "ecourtsUrl" in bench ? bench.ecourtsUrl : null,
        fallbackCauseListUrl: "ecourtsUrl" in bench ? (bench.fallbackCauseListUrl ?? null) : null,
        site: site?.site ?? null,
        siteUrl: site?.siteUrl ?? null,
        siteCode: site?.siteCode ?? null,
        position,
      };
    }),
  );
  if (rows.length === 0) return 0;
  // Matched by court and name: an official-site bench has no eCourts URL to match on.
  await tx
    .insert(benches)
    .values(rows)
    .onConflictDoUpdate({
      target: [benches.highCourtId, benches.name],
      set: {
        ecourtsUrl: sql`excluded.ecourts_url`,
        position: sql`excluded.position`,
        fallbackCauseListUrl: sql`excluded.fallback_cause_list_url`,
        site: sql`excluded.site`,
        siteUrl: sql`excluded.site_url`,
        siteCode: sql`excluded.site_code`,
      },
    });
  return rows.length;
}

async function seedSearches(tx: Tx) {
  const idByName = new Map(seedCourts.map((court) => [court.name.toLowerCase(), court.id]));
  for (const seed of seedCourtSearches) {
    const highCourtId = idByName.get(seed.courtName.toLowerCase());
    if (!highCourtId) throw new Error(`court-searches: no court named "${seed.courtName}" in high-courts.ts`);
    const row = { highCourtId, notes: seed.notes ?? null, searches: seed.searches };
    await tx.insert(courtSearches).values(row).onConflictDoUpdate({ target: courtSearches.highCourtId, set: row });
  }
}

/** Seeding rewrites court data in place: on a shared database, only when asked for by name. */
function checkTarget() {
  if (isLocalDatabase(env.databaseUrl) || process.env.SEED_REMOTE === "yes") return;
  throw new Error(
    `DATABASE_URL points at ${databaseHost(env.databaseUrl) || "a remote database"}, not a local one. ` +
      "Seeding there overwrites the live court data. If that is really meant: SEED_REMOTE=yes pnpm db:seed",
  );
}

async function main() {
  checkTarget();
  await db.transaction(async (tx) => {
    await seedHighCourts(tx);
    const benchCount = await seedBenches(tx);
    await seedSearches(tx);
    console.log(
      `Seeded ${seedCourts.length} courts, ${benchCount} benches, ${seedCourtSearches.length} search configs.`,
    );
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(closeDb);
