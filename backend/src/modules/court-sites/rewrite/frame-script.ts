/**
 * Script injected into every framed court page. It keeps the page working inside the mirror:
 *   - links / forms / AJAX to the court's site are sent through the mirror;
 *   - PDFs are handed to the app (Chrome shows no PDFs in a sandboxed frame);
 *   - links to other websites open in a new tab;
 *   - the app is told as soon as the page can be shown (it need not wait for every image).
 * It runs in the court page, so it is plain ES5 in a string.
 */
export function frameScript(courtId: number, sites: string[]) {
  return `(function () {
  var ID = ${courtId}, SITES = ${JSON.stringify(sites)};
  function siteOf(h) { h = h.toLowerCase(); return h.split(".").slice(/\\.(gov|nic|co|org|ac|res)\\.in$/.test(h) ? -3 : -2).join("."); }
  function abs(u) { try { return new URL(u, document.baseURI); } catch (e) { return null; } }
  function ours(a) { return !!a && /^https?:$/.test(a.protocol) && a.origin !== location.origin && SITES.indexOf(siteOf(a.hostname)) >= 0; }
  // This page's mirror root, e.g. "/api/courts/7/site/https/bombayhighcourt.gov.in".
  var ROOT = (location.pathname.match(/^\\/api\\/courts\\/\\d+\\/site\\/https?\\/[^\\/]+/) || [""])[0];
  var MIRROR = "/api/courts/" + ID + "/site/";
  /** Any URL the page uses → the mirror URL to request instead (or the URL unchanged). */
  function wrap(u) {
    var a = abs(u);
    if (!a || !/^https?:$/.test(a.protocol)) return u;
    if (a.origin === location.origin) {
      // Root-relative ("/documents/x.pdf"), or "../" above the site root: back into the mirror.
      return ROOT && a.pathname.indexOf(MIRROR) !== 0 ? location.origin + ROOT + a.pathname + a.search + a.hash : a.href;
    }
    return ours(a) ? location.origin + MIRROR + a.protocol.slice(0, -1) + "/" + a.host + a.pathname + a.search + a.hash : u;
  }
  // The frame is sandboxed, and Chrome shows no PDFs there: the app opens them instead.
  function showPdf(u, fromPage) {
    parent.postMessage({ type: "court-frame:pdf", url: u + (u.indexOf("?") < 0 ? "?" : "&") + "__raw=1", fromPage: fromPage }, "*");
  }
  // Pages of the court's site stay in the frame, PDFs open in the app's viewer,
  // other websites open in a new tab.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!el || e.defaultPrevented) return;
    var href = el.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return;
    var a = abs(href);
    if (!a || !/^https?:$/.test(a.protocol)) return;
    var w = abs(wrap(a.href));
    if (w.origin !== location.origin) {
      e.preventDefault();
      window.open(a.href, "_blank", "noopener");
    } else if (/\\.pdf$/i.test(w.pathname)) {
      e.preventDefault();
      showPdf(w.href, true);
    } else if (w.href !== a.href || el.target) {
      e.preventDefault();
      location.href = w.href;
    }
  }, true);
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f && f.tagName === "FORM") f.action = wrap(f.action);
  }, true);
  // AJAX (many display boards refresh themselves this way)
  var open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) { arguments[1] = wrap(String(u)); return open.apply(this, arguments); };
  if (window.fetch) {
    var f0 = window.fetch;
    window.fetch = function (input, init) {
      if (typeof input === "string" || input instanceof URL) input = wrap(String(input));
      else if (input && input.url) input = new Request(wrap(input.url), input);
      return f0.call(this, input, init);
    };
  }
  // The page's content is there: the app can drop its loading skeleton (images may still be coming).
  function ready() { parent.postMessage({ type: "court-frame:ready" }, "*"); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();`;
}
