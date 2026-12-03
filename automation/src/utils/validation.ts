import { HttpError } from "./http-error.js";

/** Cause-list dates are DD-MM-YYYY everywhere in this API (the format eCourts uses). */
export function parseDate(value: string | undefined): string {
    const date = value?.trim() ?? "";
    const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(date);
    if (!m) throw new HttpError(400, "date is required as DD-MM-YYYY");
    const [, d, mo, y] = m.map(Number);
    const check = new Date(Date.UTC(y, mo - 1, d));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
        throw new HttpError(400, `${date} is not a real date`);
    }
    return date;
}

export function parseId(value: string | undefined): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "court id must be a positive whole number");
    return id;
}

/** eCourts state / district / court codes. */
export function parseCode(value: string | undefined, name: string): string {
    if (!value || !/^\d{1,3}$/.test(value)) throw new HttpError(400, `${name} must be a number`);
    return value;
}

/** The encrypted file name eCourts gives each list (base64). */
export function parseFilename(value: string | undefined): string {
    if (!value || !/^[A-Za-z0-9+/=]{8,200}$/.test(value)) throw new HttpError(400, "filename is not a valid eCourts cause-list file");
    return value;
}
