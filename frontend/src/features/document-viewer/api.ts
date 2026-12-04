import { apiUrl, errorFrom, unreachable } from "@/lib/api-client";

const PDF_TIMEOUT_MS = 180_000;

export const pdfApi = {
  /** Full URL of a PDF the backend serves (for "open in a new tab"). */
  url: (pdfPath: string) => apiUrl(pdfPath),

  /** Downloads a PDF and returns a blob: URL for an <iframe>. The caller must revoke it. */
  async blobUrl(pdfPath: string, signal: AbortSignal): Promise<string> {
    let res: Response;
    try {
      res = await fetch(apiUrl(pdfPath), { signal: AbortSignal.any([signal, AbortSignal.timeout(PDF_TIMEOUT_MS)]) });
    } catch (error) {
      if (signal.aborted) throw error;
      throw unreachable(error);
    }
    if (!res.ok) throw await errorFrom(res);
    const blob = await res.blob();
    if (!blob.type.includes("pdf")) throw new Error("The backend did not return a PDF");
    return URL.createObjectURL(blob);
  },
};
