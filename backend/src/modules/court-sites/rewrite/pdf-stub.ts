const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Marks a request from the app's own PDF frame, which wants the file itself (not this stub). */
export const RAW_PARAM = "__raw";

/**
 * Chrome shows no PDFs inside a sandboxed iframe, so a PDF opened in the court frame is
 * replaced by this page: it asks the app to show the PDF in its own frame, then steps the
 * court frame back to the page the link was on.
 */
export function pdfStub(path: string): string {
  const raw = `${path}${path.includes("?") ? "&" : "?"}${RAW_PARAM}=1`;
  return `<!doctype html><meta charset="utf-8"><body style="font:14px system-ui;padding:24px;color:#555">
Opening the PDF… <a href="${escapeHtml(raw)}" target="_blank">Open it in a new tab</a>
<script>
  var fromPage = document.referrer.indexOf(location.origin + "/api/courts/") === 0;
  parent.postMessage({ type: "court-frame:pdf", url: location.origin + ${JSON.stringify(raw)}, fromPage: fromPage }, "*");
  if (fromPage) history.back();
</script>`;
}
