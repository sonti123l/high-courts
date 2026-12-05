/**
 * pnpm search <courtId> <kind> <DD-MM-YYYY> [key=value ...]
 *   courtId: the court's id (GET /api/court-searches lists the courts that have a config)
 *   kind:    entire | caseNumber | advocateName | advocateCode
 *   e.g.     pnpm search 6 caseNumber 02-12-2026 caseNumber=WA/1260/2026
 */
import type { AutomationInput, SearchKind } from "@highcourts/shared";
import { closeDb } from "../db/client.js";
import { getCourtSearch } from "../modules/court-searches/court-searches.service.js";
import { closeOcrWorkers } from "../shared/ocr/worker-pool.js";
import { runSearch } from "./run-search.js";

async function main() {
  const [id = "10", kind = "entire", date = new Date().toLocaleDateString("en-GB").replaceAll("/", "-"), ...pairs] =
    process.argv.slice(2);

  const court = await getCourtSearch(Number(id));
  const search = court.searches.find((s) => s.kind === kind);
  // Start from the configured defaults, then apply key=value overrides.
  const input: AutomationInput = { date };
  for (const f of search?.fields ?? []) if (f.default) input[f.input] = f.default;
  for (const pair of pairs) {
    const [key, ...rest] = pair.split("=");
    (input as Record<string, string>)[key] = rest.join("=");
  }

  console.log("Starting High Court automation...", input);
  const result = await runSearch(Number(id), kind as SearchKind, input);
  console.log(
    JSON.stringify(
      { ...result, tables: result.tables.map((t) => `${t.length} rows`), text: result.text.slice(0, 300) },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error("Execution failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    closeOcrWorkers();
    return closeDb();
  });
