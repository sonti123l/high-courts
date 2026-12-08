import { siteOf } from "../mirror-path.js";

/** Some court pages keep a session (ASP.NET, PHP): one small cookie jar per site. */
const jars = new Map<string, Map<string, string>>();

/** `own`: a visit's private jar (ProxyRequest.jar) instead of the site's shared one. */
export function cookieHeader(url: URL, own?: Map<string, string>): string | undefined {
  const jar = own ?? jars.get(siteOf(url.hostname));
  return jar?.size ? [...jar].map(([name, value]) => `${name}=${value}`).join("; ") : undefined;
}

export function storeCookies(url: URL, headers: Headers, own?: Map<string, string>): void {
  const site = siteOf(url.hostname);
  const jar = own ?? jars.get(site) ?? new Map<string, string>();
  for (const cookie of headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const i = pair.indexOf("=");
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
  if (!own) jars.set(site, jar);
}
