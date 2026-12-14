/**
 * What a visitor reads when something fails. The app does not say where its data comes from, but
 * the errors inside it do ("www.sci.gov.in did not return the PDF"), as they must for finding the
 * fault. So a message naming a source is logged, and the visitor gets a plain one instead.
 */
const NAMES_SOURCE =
  /e-?courts|(high|supreme) court|court['’]?s? (own )?(web)?site|website|\b[\w-]+\.(gov|nic|co|org)\.in\b|\b[\w-]+\.in\b/i;

const UNAVAILABLE = "This is not available right now.";
const TRY_AGAIN = "This could not be loaded right now. Please try again in a minute.";

export function publicMessage(message: string, status = 502): string {
  if (!NAMES_SOURCE.test(message)) return message;
  console.warn(`[error ${status}] ${message}`);
  return status === 404 ? UNAVAILABLE : TRY_AGAIN;
}
