/** Shown when eCourts did not answer and the bench's lists were read from the court's own website. */
export function CourtSiteNotice({ link }: { link?: string }) {
  return (
    <p className="mx-11 mb-2 rounded-md bg-sky-50 px-3 py-2 text-sky-900 text-xs">
      eCourts is not answering right now, so these lists come from{" "}
      {link ? (
        <a href={link} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          the court's own website
        </a>
      ) : (
        "the court's own website"
      )}
      . They may be named and grouped differently.
    </p>
  );
}
