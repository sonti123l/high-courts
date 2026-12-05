/** Courts publish by Indian time, so the saved copy's time is shown in it too. */
const timeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

/** Shown when eCourts did not answer and the bench's lists are the API's last saved copy. */
export function StaleNotice({ fetchedAt }: { fetchedAt: string }) {
  return (
    <p className="mx-11 mb-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-xs">
      eCourts is not answering right now. These are the lists as they were at {timeFormat.format(new Date(fetchedAt))}{" "}
      IST; newer lists may be missing.
    </p>
  );
}
