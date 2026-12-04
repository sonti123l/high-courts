import { useEffect, useState } from "react";
import { pdfApi } from "./api";

export type PdfState = { status: "loading" } | { status: "ready"; url: string } | { status: "error"; message: string };

/**
 * Fetches a PDF into a blob: URL (revoked on change / unmount).
 * `retry()` fetches it again after an error.
 */
export function usePdfBlob(pdfPath: string) {
  const [state, setState] = useState<PdfState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is the retry trigger
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    setState({ status: "loading" });
    pdfApi
      .blobUrl(pdfPath, controller.signal)
      .then((u) => {
        url = u;
        setState({ status: "ready", url: u });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [pdfPath, attempt]);

  return { state, retry: () => setAttempt((n) => n + 1) };
}
