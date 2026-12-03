import type { Context } from "hono";
import { downloadCauseListPdf } from "../services/ecourts.service.js";
import { HttpError } from "../utils/http-error.js";
import { parseCode, parseDate, parseFilename } from "../utils/validation.js";

/** GET /api/cause-list/pdf?state=&dist=&court=&date=DD-MM-YYYY&filename= */
export async function getCauseListPdfHandler(c: Context) {
    const bench = {
        state: parseCode(c.req.query("state"), "state"),
        dist: parseCode(c.req.query("dist"), "dist"),
        court: parseCode(c.req.query("court"), "court"),
    };
    const date = parseDate(c.req.query("date"));
    const filename = parseFilename(c.req.query("filename"));

    const result = await downloadCauseListPdf(bench, date, filename);
    if (!result.ok) throw new HttpError(502, result.message);

    return c.body(result.pdf as Uint8Array<ArrayBuffer>, 200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="causelist_${bench.state}_${bench.court}_${date}.pdf"`,
    });
}
