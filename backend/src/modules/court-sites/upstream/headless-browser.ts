import { type Browser, chromium, type Page } from "playwright";

const NAVIGATION_TIMEOUT_MS = 45_000;

let browser: Promise<Browser> | undefined;

/** One shared headless Chrome, relaunched if it crashes or is closed. */
function getBrowser(): Promise<Browser> {
  browser ??= chromium.launch({ headless: true }).then(
    (b) => {
      b.on("disconnected", () => {
        browser = undefined;
      });
      return b;
    },
    (error) => {
      browser = undefined;
      throw error;
    },
  );
  return browser;
}

const sessions = new Map<string, Promise<Page>>();

/** A page open on the URL's origin (any page will do: requests are made from it with fetch()). */
export function pageOnOrigin(url: URL): Promise<Page> {
  let session = sessions.get(url.origin);
  if (!session) {
    session = (async () => {
      const context = await (await getBrowser()).newContext();
      const page = await context.newPage();
      await page.goto(`${url.origin}/`, { waitUntil: "commit", timeout: NAVIGATION_TIMEOUT_MS });
      page.on("close", () => sessions.delete(url.origin));
      return page;
    })();
    session.catch(() => sessions.delete(url.origin));
    sessions.set(url.origin, session);
  }
  return session;
}

/** Closes the shared Chrome, if it was started, so scripts can exit. */
export async function closeBrowser(): Promise<void> {
  const running = browser;
  browser = undefined;
  sessions.clear();
  const b = await running?.catch(() => undefined);
  await b?.close();
}
