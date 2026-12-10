/** Courts publish by Indian time, so a saved copy's time is shown in it too ("10 Dec, 11:45 am"). */
const timeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export const indiaTime = (iso: string) => timeFormat.format(new Date(iso));
