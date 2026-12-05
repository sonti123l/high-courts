import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { pdfApi } from "./api";

/** `retryable` is false when the backend answered that the PDF does not exist (404): trying again cannot help. */
export type PdfState =
  | { status: "loading" }
  | { status: "ready"; url: string; html: boolean }
  | { status: "error"; message: string; retryable: boolean };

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
      .then((doc) => {
        url = doc.url;
        setState({ status: "ready", ...doc });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({
            status: "error",
            message: error instanceof Error ? error.message : String(error),
            retryable: !(error instanceof ApiError && error.status === 404),
          });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [pdfPath, attempt]);

  return { state, retry: () => setAttempt((n) => n + 1) };
}
