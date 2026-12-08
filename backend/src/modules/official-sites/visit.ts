import { fetchFromCourtSite } from "../court-sites/upstream/index.js";

/**
 * One visit to a court's site with its own cookies, apart from the site's shared jar: a case
 * search behind a CAPTCHA the visitor types has to keep the session the CAPTCHA was drawn in,
 * and two visitors searching at once must not share it. The session is saved between the
 * visitor's two requests (the CAPTCHA, then the search), which may reach different servers.
 */

/** What is kept between the two requests: the site's cookies and any form fields it needs back. */
export interface VisitState {
  cookies: Record<string, string>;
  fields?: Record<string, string>;
}

const AJAX = { "x-requested-with": "XMLHttpRequest", accept: "application/json, text/javascript, */*" };
const FORM = { "content-type": "application/x-www-form-urlencoded" };

/** Some court servers label their CAPTCHA picture text/html: its type is read from its first bytes. */
function imageData(body: Uint8Array, contentType: string | null): string {
  const base64 = Buffer.from(body).toString("base64");
  const type = base64.startsWith("/9j/")
    ? "image/jpeg"
    : base64.startsWith("iVBOR")
      ? "image/png"
      : base64.startsWith("R0lGOD")
        ? "image/gif"
        : contentType?.split(";")[0];
  if (!type?.startsWith("image/")) throw new Error("The court's site did not send a CAPTCHA picture");
  return `data:${type};base64,${base64}`;
}

/** A data: URL for a CAPTCHA a site sends as data (base64 PNG) rather than as a picture address. */
export const pngData = (base64: string) => `data:image/png;base64,${base64}`;

export class SiteVisit {
  readonly jar: Map<string, string>;
  fields: Record<string, string>;

  constructor(state?: VisitState) {
    this.jar = new Map(Object.entries(state?.cookies ?? {}));
    this.fields = { ...state?.fields };
  }

  state(): VisitState {
    return { cookies: Object.fromEntries(this.jar), fields: this.fields };
  }

  private async send(url: string, method: string, headers: Record<string, string>, body?: string) {
    const res = await fetchFromCourtSite(new URL(url), {
      method,
      headers: new Headers(headers),
      body: body === undefined ? undefined : (new TextEncoder().encode(body).buffer as ArrayBuffer),
      jar: this.jar,
    });
    if (res.status !== 200) throw new Error(`${new URL(url).hostname} answered HTTP ${res.status}`);
    return res;
  }

  /** A page's HTML. */
  async page(url: string): Promise<string> {
    return new TextDecoder().decode((await this.send(url, "GET", { accept: "text/html,*/*" })).body);
  }

  /** An image (the CAPTCHA), as a data: URL the visitor's browser can show. */
  async image(url: string): Promise<string> {
    const res = await this.send(url, "GET", { accept: "image/*" });
    return imageData(res.body, res.headers.get("content-type"));
  }

  /** A form posted the way the page's own script posts it; the answer as text. */
  async postAjax(url: string, form: Record<string, string>): Promise<string> {
    const body = new URLSearchParams(form).toString();
    return new TextDecoder().decode((await this.send(url, "POST", { ...AJAX, ...FORM }, body)).body);
  }

  /** A form posted like a browser submits it; the answer's HTML. */
  async postForm(url: string, form: Record<string, string>): Promise<string> {
    const body = new URLSearchParams(form).toString();
    return new TextDecoder().decode((await this.send(url, "POST", FORM, body)).body);
  }
}
