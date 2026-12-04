/**
 * Fails when a source file grows past MAX_LINES. Long files are where code stops being
 * readable: split by responsibility (a component, a hook, a helper) instead.
 * Seed data and generated files are data, not code, so they are skipped.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const MAX_LINES = 200;
const SOURCE = /\.(ts|tsx|mjs)$/;
const SKIP = [/routeTree\.gen\.ts$/, /\/db\/seed\/data\//, /\/drizzle\//];

const files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" })
  .split("\n")
  .filter((f) => SOURCE.test(f) && !SKIP.some((re) => re.test(f)) && existsSync(f));

const tooLong = files
  .map((file) => ({ file, lines: readFileSync(file, "utf8").split("\n").length }))
  .filter(({ lines }) => lines > MAX_LINES)
  .sort((a, b) => b.lines - a.lines);

if (tooLong.length) {
  console.error(`Files over ${MAX_LINES} lines — split them by responsibility:`);
  for (const { file, lines } of tooLong) console.error(`  ${lines.toString().padStart(5)}  ${file}`);
  process.exit(1);
}
console.log(`check:files — ${files.length} files, all ≤ ${MAX_LINES} lines`);
