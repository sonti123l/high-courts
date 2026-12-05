/**
 * pnpm audit:sites [--save] [--no-browser]
 *   Opens every court's display board and roster page and reports how each one can be reached:
 *   direct (plain fetch, works everywhere), repaired (fixed-up TLS, works everywhere),
 *   browser (needs Chrome: works locally, NOT on Vercel), or not at all.
 *   --save        store what was found in court_site_routes, so servers skip the failing tries
 *   --no-browser  skip Chrome, to see what Vercel (which has none) can reach
 */
import { closeDb } from "../../../db/client.js";
import { listCourts } from "../../courts/courts.service.js";
import { closeBrowser } from "../upstream/headless-browser.js";
import { forgetRoute, rememberRoute } from "../upstream/route-memory.js";
import { type ProbeResult, probe, type Way } from "./probe.js";

const CONCURRENCY = 6;
const COST: Record<Way, number> = { direct: 0, repaired: 1, browser: 2 };

interface Checked extends ProbeResult {
  court: string;
  page: string;
  url: URL;
}

/** Runs `fn` over `items`, at most `limit` at a time, keeping their order. */
async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return out;
}

function report(results: Checked[]) {
  for (const r of results) {
    const how = r.way ?? "FAILED";
    const status = r.status === undefined ? "" : r.status >= 400 ? `HTTP ${r.status}!` : `HTTP ${r.status}`;
    console.log(
      `${how.padEnd(8)} ${status.padEnd(9)} ${`${r.ms} ms`.padStart(8)}  ${r.court} — ${r.page}  ${r.url.href}`,
    );
    if (r.way !== "direct" && r.reason) console.log(`${" ".repeat(29)}↳ ${r.reason}`);
  }
  const count = (way: Way | null) => results.filter((r) => r.way === way).length;
  console.log(
    `\n${results.length} pages: ${count("direct")} direct, ${count("repaired")} repaired TLS, ` +
      `${count("browser")} need Chrome, ${count(null)} unreachable, ` +
      `${results.filter((r) => (r.status ?? 0) >= 400).length} answered with an HTTP error`,
  );
}

/** One route per site: the costliest way any of its pages needed. Sites nothing reached are left as they are. */
async function save(results: Checked[]) {
  const needed = new Map<string, Way>();
  for (const r of results) {
    if (!r.way) continue;
    const before = needed.get(r.url.origin);
    if (!before || COST[r.way] > COST[before]) needed.set(r.url.origin, r.way);
  }
  for (const [origin, way] of needed) {
    if (way === "direct") await forgetRoute(origin);
    else await rememberRoute(origin, way);
  }
  const saved = [...needed.values()].filter((way) => way !== "direct").length;
  console.log(`court_site_routes: ${saved} of ${needed.size} sites need more than a plain fetch, saved.`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const browser = !args.has("--no-browser");

  const pages = (await listCourts()).flatMap((court) =>
    [
      { page: "display board", link: court.displayBoard },
      { page: "roster", link: court.roster },
    ].flatMap(({ page, link }) => (link ? [{ court: court.name, page, url: new URL(link.url) }] : [])),
  );
  console.log(`Checking ${pages.length} pages${browser ? "" : " (without Chrome)"}…\n`);

  const results = await mapLimited(pages, CONCURRENCY, async (p) => ({ ...p, ...(await probe(p.url, { browser })) }));
  report(results);
  if (args.has("--save")) await save(results);
}

main()
  .catch((error) => {
    console.error("Audit failed:", error);
    process.exitCode = 1;
  })
  // Kept-alive connections to court sites would otherwise hold the process open.
  .finally(async () => {
    await closeBrowser();
    await closeDb();
    process.exit();
  });
