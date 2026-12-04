import { type RefObject, useEffect, useState } from "react";
import { API_ORIGIN } from "./api";

export interface FramePdf {
  url: string;
  /** True when a link on the framed page opened it (so "Back to page" makes sense). */
  fromPage: boolean;
}

/**
 * Messages from the mirrored court page (its injected script, see the backend's frame-script.ts):
 * - "court-frame:ready": the page's content is there; images may still be loading.
 * - "court-frame:pdf": a PDF to show. Chrome shows no PDFs in a sandboxed frame, so the app does.
 * Only messages from our own frame and the API's origin are accepted.
 */
export function useFrameMessages(frame: RefObject<HTMLIFrameElement | null>, onReady: () => void) {
  const [pdf, setPdf] = useState<FramePdf | null>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== API_ORIGIN || e.source !== frame.current?.contentWindow) return;
      const data = e.data as { type?: string; url?: unknown; fromPage?: unknown };
      if (data?.type === "court-frame:ready") return onReady();
      if (data?.type !== "court-frame:pdf" || typeof data.url !== "string") return;
      if (new URL(data.url).origin !== API_ORIGIN) return;
      setPdf({ url: data.url, fromPage: data.fromPage === true });
      onReady();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frame, onReady]);

  return { pdf, setPdf };
}
