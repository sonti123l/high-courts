/**
 * Kerala's roster is a pop-up on the court's home page: a list of rosters by date, each sent as a
 * PDF inside the answer to a small form. The home page itself is 2.5 MB, and in a frame its visitor
 * counter loads it into itself again and again. So only the list is taken from it, on a page of our
 * own that asks for the chosen roster the way the pop-up does and draws it with the site's own pdf.js.
 */
const STYLE = `body { margin: 0; padding: 16px; font: 15px system-ui, sans-serif; color: #222; background: #fff }
label { font-weight: 600 } select { display: block; width: 100%; margin: 6px 0 16px; padding: 8px; font: inherit }
canvas { display: block; max-width: 100%; margin: 0 auto 16px; border: 1px solid #ddd }`;

/** Runs in the page (plain ES5, like the frame script). `asked` drops an answer overtaken by a newer choice. */
const SCRIPT = `(function () {
  var list = document.getElementById("evid"), pages = document.getElementById("pages"), asked = 0;
  pdfjsLib.GlobalWorkerOptions.workerSrc = "js/pdf.worker.min.js";
  function say(text) { pages.textContent = text; }
  function draw(pdf, n, mine) {
    if (n > pdf.numPages || mine !== asked) return;
    return pdf.getPage(n).then(function (page) {
      if (mine !== asked) return;
      var view = page.getViewport({ scale: 1.5 }), canvas = document.createElement("canvas");
      canvas.width = view.width; canvas.height = view.height;
      if (n === 1) say("");
      pages.appendChild(canvas);
      return page.render({ canvasContext: canvas.getContext("2d"), viewport: view }).promise;
    }).then(function () { return draw(pdf, n + 1, mine); });
  }
  function show() {
    var mine = ++asked;
    if (!list.value) return say("");
    say("Loading the roster\\u2026");
    fetch(location.pathname, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "roster=1&evid=" + encodeURIComponent(list.value)
    }).then(function (r) { return r.text(); }).then(function (html) {
      var found = /application\\/pdf;base64,([A-Za-z0-9+\\/=\\s]+)/.exec(html);
      if (!found) throw new Error("no PDF in the answer");
      return pdfjsLib.getDocument({ data: atob(found[1].replace(/\\s/g, "")) }).promise;
    }).then(function (pdf) { return draw(pdf, 1, mine); }).catch(function (error) {
      console.error(error);
      if (mine === asked) say("This roster could not be loaded. Please choose it again.");
    });
  }
  list.addEventListener("change", show);
  show();
})();`;

/** The roster page, or null when the home page no longer has the list. */
export function keralaRoster(html: string): string | null {
  const list = html.match(/<select\b[^>]*\bid="evid"[^>]*>([\s\S]*?)<\/select>/)?.[1];
  if (!list || !/<option value="\d+"/.test(list)) return null;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Roster</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${STYLE}</style>
<script src="js/pdf.min.js"></script></head><body>
<label for="evid">Select roster</label><select id="evid">${list}</select><div id="pages"></div>
<script>${SCRIPT}</script></body></html>`;
}
