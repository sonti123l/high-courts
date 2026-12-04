import { createMiddleware } from "hono/factory";
import { allowedSites } from "./allowed-sites.js";
import { isCourtUrl, MIRROR_PREFIX, mirrorPath, parseMirrorPath } from "./mirror-path.js";

/**
 * A request from a framed court page that missed the mirror, e.g.
 *   - root-relative URLs: "/bhc/theme/style.css";
 *   - "../" climbing above the site root, which in the mirror eats into the prefix:
 *     "/api/courts/18/site/https/Images/logo.jpg".
 * Returns the mirror path it should have hit (using the page in the Referer), or null.
 */
export async function mirrorRedirect(pathAndQuery: string, referer: string | undefined): Promise<string | null> {
  if (!referer || !URL.canParse(referer)) return null;
  const ref = new URL(referer);
  const from = parseMirrorPath(ref.pathname + ref.search);
  if (!from) return null;

  // Already a valid mirror path of this court's sites: nothing to fix.
  const self = parseMirrorPath(pathAndQuery);
  if (self) {
    try {
      if (isCourtUrl(self.url, await allowedSites(self.courtId))) return null;
    } catch {
      return null; // unknown court: let the route answer 404
    }
  }

  const scheme = from.url.protocol.slice(0, -1);
  let real = pathAndQuery;
  for (const prefix of [`${MIRROR_PREFIX}${from.courtId}/site/${scheme}/`, `${MIRROR_PREFIX}${from.courtId}/site/`]) {
    if (pathAndQuery.startsWith(prefix)) {
      real = `/${pathAndQuery.slice(prefix.length)}`;
      break;
    }
  }
  return mirrorPath(from.courtId, new URL(real, from.url.origin));
}

/** App-wide middleware: sends stray requests from framed court pages back into the mirror. */
export const redirectStrayMirrorRequests = createMiddleware(async (c, next) => {
  const url = new URL(c.req.url);
  const to = await mirrorRedirect(url.pathname + url.search, c.req.header("referer"));
  if (to) return c.redirect(to, 307);
  await next();
});
