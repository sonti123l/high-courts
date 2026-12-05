/**
 * A cause list some court sites give only as data (rows the site's own page draws as a table),
 * rendered here as one plain, printable HTML page for the document viewer. Every value is
 * escaped and the page has no scripts; the route also sends a CSP that forbids them.
 */
export interface ListDocument {
  /** The coram, one judge a line. */
  title: string[];
  /** Court hall, list kind, date… one a line. */
  lines: string[];
  headers: string[];
  /** Rows under their stage headings, in list order. A cell's lines are separated by "\n". */
  groups: { heading?: string; rows: string[][] }[];
  /** Where the list comes from, shown at the foot. */
  source: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const cell = (value: string) => value.split("\n").map(escapeHtml).join("<br>");

const STYLE = `
  body { font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #18181b; margin: 0; padding: 24px; }
  header { text-align: center; margin-bottom: 16px; }
  h1 { font-size: 15px; margin: 0; font-weight: 600; }
  header p { margin: 2px 0; color: #52525b; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #e4e4e7; padding: 6px 8px; vertical-align: top; text-align: left; }
  thead th { background: #f4f4f5; position: sticky; top: 0; font-weight: 600; }
  td.no { text-align: center; white-space: nowrap; }
  tr.stage td { background: #fafafa; text-align: center; font-weight: 600; }
  footer { margin-top: 16px; color: #71717a; font-size: 12px; }
  @media print { body { padding: 0; } thead th { position: static; } }
`;

export function renderListPage(doc: ListDocument): string {
  const body = doc.groups
    .map((group) => {
      const stage = group.heading
        ? `<tr class="stage"><td colspan="${doc.headers.length}">${escapeHtml(group.heading)}</td></tr>`
        : "";
      const rows = group.rows
        .map((row) => `<tr>${row.map((v, i) => `<td${i === 0 ? ' class="no"' : ""}>${cell(v)}</td>`).join("")}</tr>`)
        .join("");
      return stage + rows;
    })
    .join("");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(doc.title.join(", "))}</title><style>${STYLE}</style></head>
<body>
<header>${doc.title.map((t) => `<h1>${escapeHtml(t)}</h1>`).join("")}${doc.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</header>
<table><thead><tr>${doc.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>
<footer>From ${escapeHtml(doc.source)}</footer>
</body></html>`;
}
