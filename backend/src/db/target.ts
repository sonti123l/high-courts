/**
 * Which database a script is about to change. Development runs against a local Postgres
 * (README "Local database"); production lives on Railway and is shared by every deployment, so a
 * script that rewrites data there must be asked for on purpose, not run by habit.
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** The database's host, e.g. "localhost" or "example.proxy.rlwy.net". */
export function databaseHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

export const isLocalDatabase = (url: string) => LOCAL_HOSTS.has(databaseHost(url));
