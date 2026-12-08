/** The browser's request, as passed on to the court's site. */
export interface ProxyRequest {
  method: string;
  body?: ArrayBuffer;
  headers: Headers;
  /** How long to wait for the site (direct fetches): for the rare answer that is slow to build. */
  timeoutMs?: number;
  /**
   * A visit's own cookies, used instead of the site's shared jar: a search behind a CAPTCHA the
   * visitor types must keep its session apart from everyone else's (official-sites/visit.ts).
   */
  jar?: Map<string, string>;
}

/** The court site's answer. */
export interface Upstream {
  /** Set when the request was redirected on the way (the in-browser fetch follows redirects). */
  finalUrl?: string;
  status: number;
  headers: Headers;
  body: Uint8Array;
}

/** Request headers passed on to the court's site. */
export const FORWARD_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "x-requested-with",
  "range",
  "if-none-match",
  "if-modified-since",
];

export const hasBody = (method: string) => method !== "GET" && method !== "HEAD";
