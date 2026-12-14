import { PAGE_TRIMS, TRIMS } from "./trims.js";

const LOADED = /<script\b[^>]*\bsrc=[^>]*>\s*<\/script>|<(?:link|img)\b[^>]*>/gi;

/**
 * The page with only its display board or roster showing (see trims.ts for what each site leaves
 * out). A site not listed there is shown as the court sends it.
 */
export function trimPage(html: string, page: URL): string {
  const trim = PAGE_TRIMS[page.host + page.pathname] ?? TRIMS[page.host];
  if (!trim || (trim.needs && !trim.needs.test(html))) return html;
  if (trim.rebuild) return trim.rebuild(html) ?? html;
  const { hide, css = "", drop } = trim;
  const hidden = hide.length ? `${hide.join(", ")} { display: none !important }` : "";
  const style = `<style>${hidden}\n${css}</style>`;
  const kept = drop ? html.replace(LOADED, (tag) => (drop.test(tag) ? "" : tag)) : html;
  // Last in the head, so it comes after the site's own stylesheets.
  return /<\/head>/i.test(kept) ? kept.replace(/<\/head>/i, (end) => style + end) : style + kept;
}
