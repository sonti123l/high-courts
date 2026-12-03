import type { Context } from "hono";
import { getCourt, listCourts } from "../services/courts.service.js";
import { getCourtCauseList } from "../services/cause-list.service.js";
import { parseDate, parseId } from "../utils/validation.js";

/** GET /api/courts */
export function listCourtsHandler(c: Context) {
    return c.json(listCourts());
}

/** GET /api/courts/:id */
export function getCourtHandler(c: Context) {
    return c.json(getCourt(parseId(c.req.param("id"))));
}

/** GET /api/courts/:id/cause-list?date=DD-MM-YYYY */
export async function getCourtCauseListHandler(c: Context) {
    const id = parseId(c.req.param("id"));
    const date = parseDate(c.req.query("date"));
    return c.json(await getCourtCauseList(id, date));
}
