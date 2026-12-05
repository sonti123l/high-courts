import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWorker, OEM, type Worker } from "tesseract.js";

/**
 * Starting a Tesseract worker takes about a second of CPU (loading the WASM engine and the
 * language data); reading a CAPTCHA with a running one takes a few dozen milliseconds. So one
 * worker per language is kept alive and readings take turns on it, and an idle worker is
 * stopped after a while so it does not hold memory for nothing.
 *
 * Tesseract downloads its language data on first use and caches it in the working folder by
 * default; the system temp folder keeps it out of the repo and is the only writable place on Vercel.
 */
const CACHE_PATH = join(tmpdir(), "tesseract-cache");
const IDLE_MS = 5 * 60_000;

interface Slot {
  worker: Promise<Worker>;
  /** The end of the last reading queued on this worker: the next one starts after it. */
  turn: Promise<unknown>;
  idle?: NodeJS.Timeout;
}

const slots = new Map<string, Slot>();

function stop(lang: string, slot: Slot) {
  if (slots.get(lang) === slot) slots.delete(lang);
  clearTimeout(slot.idle);
  slot.worker.then((w) => w.terminate()).catch(() => {});
}

/** Runs `use` with the language's worker, after any reading already waiting for it. */
export function withWorker<T>(languages: string | string[], use: (worker: Worker) => Promise<T>): Promise<T> {
  const lang = [languages].flat().join("+");
  let slot = slots.get(lang);
  if (!slot) {
    slot = { worker: createWorker(languages, OEM.LSTM_ONLY, { cachePath: CACHE_PATH }), turn: Promise.resolve() };
    slots.set(lang, slot);
  }
  const current = slot;
  clearTimeout(current.idle);
  const run = current.turn.then(async () => {
    try {
      return await use(await current.worker);
    } catch (error) {
      stop(lang, current); // a failed worker is replaced on the next reading
      throw error;
    }
  });
  current.turn = run.catch(() => {});
  current.turn.then(() => {
    if (slots.get(lang) !== current) return;
    current.idle = setTimeout(() => stop(lang, current), IDLE_MS);
    current.idle.unref(); // never keeps a script alive
  });
  return run;
}

/** Stops every worker, so a script can exit. */
export function closeOcrWorkers(): void {
  for (const [lang, slot] of slots) stop(lang, slot);
}
