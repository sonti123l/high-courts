import { fetchFromCourtSite } from "../court-sites/upstream/index.js";

/**
 * Requests to a court's own site, through the court-site fetcher: it knows how to reach each
 * court's server (TLS repair, remembered route) and keeps the site's cookies, so a page and the
 * requests its scripts make share one visit, as in a browser.
 */
const AJAX = { "x-requested-with": "XMLHttpRequest", accept: "application/json, text/javascript, */*" };

async function send(url: string, method: string, headers: Record<string, string>, body?: string) {
  const res = await fetchFromCourtSite(new URL(url), {
    method,
    headers: new Headers(headers),
    body: body === undefined ? undefined : (new TextEncoder().encode(body).buffer as ArrayBuffer),
  });
  if (res.status !== 200) throw new Error(`${new URL(url).hostname} answered HTTP ${res.status}`);
  return new TextDecoder().decode(res.body);
}

/** A page's HTML. */
export const getPage = (url: string) => send(url, "GET", {});

/** What the page's own scripts get: JSON, asked for the way jQuery asks. */
export async function getJson<T>(url: string): Promise<T> {
  return JSON.parse(await send(url, "GET", AJAX)) as T;
}

/** A form posted the way the page's scripts post it; the answer parsed as JSON. */
export async function postFormJson<T>(url: string, form: Record<string, string>): Promise<T> {
  const body = new URLSearchParams(form).toString();
  return JSON.parse(
    await send(url, "POST", { ...AJAX, "content-type": "application/x-www-form-urlencoded" }, body),
  ) as T;
}

/** A form posted the way the page's scripts post it; the answer as text (an HTML fragment). */
export const postFormAjax = (url: string, form: Record<string, string>) =>
  send(
    url,
    "POST",
    { ...AJAX, "content-type": "application/x-www-form-urlencoded" },
    new URLSearchParams(form).toString(),
  );

/** A form posted like a browser submits it; the answer's HTML. */
export const postFormPage = (url: string, form: Record<string, string>) =>
  send(url, "POST", { "content-type": "application/x-www-form-urlencoded" }, new URLSearchParams(form).toString());

/** HTML → plain text: tags dropped, entities decoded, spaces collapsed. */
export const textOf = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t\r]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
