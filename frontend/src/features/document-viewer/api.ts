import { apiUrl, errorFrom, unreachable } from "@/lib/api-client";

const PDF_TIMEOUT_MS = 180_000;

export const pdfApi = {
  /** Full URL of a PDF the backend serves (for "open in a new tab"). */
  url: (pdfPath: string) => apiUrl(pdfPath),

  /**
   * Downloads a document and returns a blob: URL for an <iframe>; the caller must revoke it.
   * Mostly PDFs; a few court sites give a cause list only as data, which the backend serves as an
   * HTML page (`html: true`: shown in a sandboxed frame).
   */
  async blobUrl(pdfPath: string, signal: AbortSignal): Promise<{ url: string; html: boolean }> {
    let res: Response;
    try {
      res = await fetch(apiUrl(pdfPath), { signal: AbortSignal.any([signal, AbortSignal.timeout(PDF_TIMEOUT_MS)]) });
    } catch (error) {
      if (signal.aborted) throw error;
      throw unreachable(error);
    }
    if (!res.ok) throw await errorFrom(res);
    const blob = await res.blob();
    const html = blob.type.includes("text/html");
    if (!html && !blob.type.includes("pdf")) throw new Error("The backend did not return a PDF");
    return { url: URL.createObjectURL(blob), html };
  },
};
