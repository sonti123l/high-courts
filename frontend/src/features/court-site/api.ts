import { API_BASE_URL } from "@/lib/api-client";

export const API_ORIGIN = new URL(API_BASE_URL).origin;

/** URL that serves a page of the court's own site (display board, roster) through the backend's mirror. */
export function mirroredPageUrl(courtId: number, pageUrl: string): string {
  const u = new URL(pageUrl);
  return `${API_BASE_URL}/api/courts/${courtId}/site/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}`;
}
