import type { Court } from "@highcourts/shared";
import { getJson } from "@/lib/api-client";

export const courtsApi = {
  list: () => getJson<Court[]>("/api/courts"),
  get: (id: number) => getJson<Court>(`/api/courts/${id}`),
};
