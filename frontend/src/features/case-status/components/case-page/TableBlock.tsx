import type { CaseCell } from "@highcourts/shared";
import { Eye, FileText } from "lucide-react";
import { Blank, isBlank } from "./blocks";

export interface ViewPdf {
  /** Which link is open, to highlight it. */
  key: string;
  headers: string[];
  row: CaseCell[];
  pdfPath: string;
}

interface Props {
  id: string;
  headers: string[];
  rows: CaseCell[][];
  activeKey: string | null;
  onView: (view: ViewPdf) => void;
}

type CellProps = { cell: CaseCell; cellKey: string; open: () => void; active: boolean };

/** A cell's content: its text, a dash when blank, or a button for a PDF link (an order). */
function CellContent({ cell, cellKey, open, active }: CellProps) {
  if (cell.pdfPath) {
    return (
      <button
        type="button"
        onClick={open}
        aria-pressed={active}
        data-pdf-key={cellKey}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 font-medium text-xs transition ${active ? "border-zinc-900 bg-zinc-900 text-white" : "bg-background hover:bg-muted"}`}
      >
        {active ? <Eye className="size-3.5" /> : <FileText className="size-3.5" />}
        {cell.text || "View"}
      </button>
    );
  }
  return isBlank(cell.text) ? <Blank /> : cell.text;
}

/**
 * A table as eCourts gives it: its columns, its rows in its order. Where the case is narrow
 * (a phone, or an order open beside it) each row becomes a card, labelled with the same
 * column names. A cell that links to a PDF opens it beside the case.
 */
export function TableBlock({ id, headers, rows, activeKey, onView }: Props) {
  const width = Math.max(headers.length, ...rows.map((r) => r.length));
  const props = (cells: CaseCell[], r: number, c: number): CellProps => {
    const key = `${id}:${r}:${c}`;
    const { pdfPath } = cells[c];
    return {
      cell: cells[c],
      cellKey: key,
      active: activeKey === key,
      open: () => pdfPath && onView({ key, headers, row: cells, pdfPath }),
    };
  };

  if (rows.length === 0) return <p className="py-3 text-muted-foreground text-sm">Nothing listed</p>;
  return (
    <>
      <ol className="divide-y @2xl:hidden">
        {rows.map((cells, r) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows come from eCourts with no id
          <li key={r}>
            <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-1.5 py-3 text-sm">
              {cells.map((_, c) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
                <div key={c} className="contents">
                  <dt className="text-muted-foreground text-xs leading-5">{headers[c] ?? ""}</dt>
                  <dd className="min-w-0 whitespace-pre-line break-words">
                    <CellContent {...props(cells, r, c)} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>

      <div className="-mx-4 hidden overflow-x-auto @2xl:block">
        <table className="w-full text-left text-sm">
          {headers.length > 0 && (
            <thead>
              <tr className="border-b bg-muted/40 text-muted-foreground text-xs">
                {headers.map((h, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: eCourts' column names can repeat
                  <th key={i} scope="col" className="px-4 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((cells, r) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows come from eCourts with no id
              <tr key={r} className="border-b transition-colors last:border-0 hover:bg-muted/30">
                {Array.from({ length: width }, (_, c) => (
                  <td
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
                    key={c}
                    className={`px-4 py-2.5 align-top ${/\s/.test(cells[c]?.text ?? "") ? "whitespace-pre-line" : "whitespace-nowrap"}`}
                  >
                    {cells[c] && <CellContent {...props(cells, r, c)} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
