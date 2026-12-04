import { siteOf } from "../mirror-path.js";

/** Some court pages keep a session (ASP.NET, PHP): one small cookie jar per site. */
const jars = new Map<string, Map<string, string>>();

export function cookieHeader(url: URL): string | undefined {
  const jar = jars.get(siteOf(url.hostname));
  return jar?.size ? [...jar].map(([name, value]) => `${name}=${value}`).join("; ") : undefined;
}

export function storeCookies(url: URL, res: Response): void {
  const site = siteOf(url.hostname);
  const jar = jars.get(site) ?? new Map<string, string>();
  for (const cookie of res.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const i = pair.indexOf("=");
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
  jars.set(site, jar);
}
