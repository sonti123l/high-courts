/**
 * Court pages are shown as the court sends them, except on sites listed here, where everything
 * around the content (menus, footer, chat bot) is left out.
 */
interface Trim {
  /** Hides what is not content. */
  css: string;
  /** Scripts, stylesheets and images not loaded at all, by address. */
  drop: RegExp;
}

const TRIMS: Record<string, Trim> = {
  // The Supreme Court's roster page: only its table, without the "SuSahayak" chat bot.
  "www.sci.gov.in": {
    css: "body > :not(main), main .page-head, main .switchViewHead { display: none !important }",
    drop: /vani-hyd\.nic\.in|vani-chatbot/i,
  },
};

const LOADED = /<script\b[^>]*\bsrc=[^>]*>\s*<\/script>|<(?:link|img)\b[^>]*>/gi;

/** The page without what its site's entry leaves out. */
export function trimPage(html: string, host: string): string {
  const trim = TRIMS[host];
  // Without a <main> the rule would hide everything: show the page whole instead.
  if (!trim || !/<main\b/i.test(html)) return html;
  const style = `<style>${trim.css}</style>`;
  return html.replace(LOADED, (tag) => (trim.drop.test(tag) ? "" : tag)).replace(/<\/head>/i, (end) => style + end);
}
