import { isCourtUrl, MIRROR_PREFIX } from "../mirror-path.js";
import { frameScript } from "./frame-script.js";
import { trimPage } from "./trim.js";

/** Absolute (and protocol-relative) URLs of the court's sites inside HTML / CSS → mirror paths. */
export function rewriteAbsoluteUrls(text: string, courtId: number, sites: string[], pageUrl: URL): string {
  return text.replace(
    /(["'(=\s])((?:https?:)?\/\/[a-z0-9.-]+(?::\d+)?)(?=[/"')\s?#])/gi,
    (whole, lead: string, origin: string) => {
      try {
        const url = new URL(origin.startsWith("//") ? pageUrl.protocol + origin : origin);
        if (!isCourtUrl(url, sites)) return whole;
        return `${lead}${MIRROR_PREFIX}${courtId}/site/${url.protocol.slice(0, -1)}/${url.host}`;
      } catch {
        return whole;
      }
    },
  );
}

/** Rewrites a court page for the mirror. Full documents also get the frame script. */
export function rewriteHtml(html: string, courtId: number, sites: string[], pageUrl: URL, isDocument: boolean): string {
  let out = rewriteAbsoluteUrls(html, courtId, sites, pageUrl)
    // These would block our script or strip the Referer that root-relative URLs rely on.
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "")
    .replace(/<meta\b[^>]*name\s*=\s*["']?referrer["']?[^>]*>/gi, "");
  if (!isDocument) return out;
  out = trimPage(out, pageUrl.host);

  const inject = `<script>${frameScript(courtId, sites)}</script>`;
  if (/<head\b[^>]*>/i.test(out)) out = out.replace(/<head\b[^>]*>/i, (tag) => tag + inject);
  else if (/<html\b[^>]*>/i.test(out)) out = out.replace(/<html\b[^>]*>/i, (tag) => tag + inject);
  else out = inject + out;
  return out;
}
