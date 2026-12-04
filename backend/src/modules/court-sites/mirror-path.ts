/** The mirror path of a court page: https://host/a/b?c → /api/courts/:id/site/https/host/a/b?c */

export const MIRROR_PREFIX = "/api/courts/";

/** "displayboard.tshc.gov.in" → "tshc.gov.in", "www.allahabadhighcourt.in" → "allahabadhighcourt.in". */
export function siteOf(host: string): string {
  const h = host.toLowerCase();
  const keep = /\.(gov|nic|co|org|ac|res)\.in$/.test(h) ? 3 : 2;
  return h.split(".").slice(-keep).join(".");
}

export const isCourtUrl = (url: URL, sites: string[]) =>
  /^https?:$/.test(url.protocol) && sites.includes(siteOf(url.hostname));

export function mirrorPath(courtId: number, url: URL): string {
  return `${MIRROR_PREFIX}${courtId}/site/${url.protocol.slice(0, -1)}/${url.host}${url.pathname}${url.search}`;
}

/** Inverse of mirrorPath (path = pathname + search of a request to this API). */
export function parseMirrorPath(path: string): { courtId: number; url: URL } | null {
  const m = /^\/api\/courts\/(\d+)\/site\/(https?)\/([^/?#]+)(.*)$/.exec(path);
  if (!m) return null;
  try {
    return { courtId: Number(m[1]), url: new URL(`${m[2]}://${m[3]}${m[4] || "/"}`) };
  } catch {
    return null;
  }
}
