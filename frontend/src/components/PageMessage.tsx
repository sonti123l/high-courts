import { Link } from "@tanstack/react-router";
import { ErrorNotice } from "./ErrorNotice";

/** Full-page error or "not found", with a way back to the map. */
export function PageMessage({ error, text }: { error?: unknown; text?: string }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-sm">
      {error !== undefined ? (
        <ErrorNotice message={error instanceof Error ? error.message : String(error)} />
      ) : (
        <p>{text}</p>
      )}
      <Link to="/" className="mt-4 inline-block underline">
        Back to the map
      </Link>
    </main>
  );
}
