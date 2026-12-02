import { createServerFn } from "@tanstack/react-start";
import type { AutomationInput, SearchKind } from "@/helpers/constants/selectors";

export type FetchCauseListInput = AutomationInput & { id: number; kind: SearchKind };

/**
 * Runs the Playwright automation for one court on the server and returns
 * the result. Playwright is imported lazily so it never reaches the browser bundle.
 */
export const fetchCauseList = createServerFn({ method: "POST" })
    .validator((data: FetchCauseListInput) => {
        if (!Number.isInteger(data?.id)) throw new Error("Invalid court id");
        if (!/^\d{2}-\d{2}-\d{4}$/.test(data.date ?? "")) {
            throw new Error("Date must be DD-MM-YYYY");
        }
        return data;
    })
    .handler(async ({ data }) => {
        const { openWebsite } = await import("../../open-website");
        const { id, kind, ...input } = data;
        return openWebsite(id, kind, input);
    });
