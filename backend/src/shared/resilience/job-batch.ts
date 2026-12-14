export interface BatchOptions {
  /** Jobs run at the same time. */
  atOnce: number;
  /** No job is started after this many ms. */
  startWindowMs: number;
  /** Pause before the failed jobs are tried once more; skipped when the window would close first. */
  retryAfterMs: number;
}

export interface BatchResult<J> {
  failed: { job: J; error: string }[];
  /** Jobs never started because the time ran out. */
  notReached: J[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `work` for every job, a few at a time, and gives the failed ones a second try. */
export async function runBatch<J>(
  jobs: J[],
  work: (job: J) => Promise<void>,
  { atOnce, startWindowMs, retryAfterMs }: BatchOptions,
): Promise<BatchResult<J>> {
  const closesAt = Date.now() + startWindowMs;

  const pass = async (todo: J[]): Promise<BatchResult<J>> => {
    const failed: BatchResult<J>["failed"] = [];
    const left = [...todo];
    const worker = async () => {
      while (left.length > 0 && Date.now() < closesAt) {
        const job = left.shift() as J;
        try {
          await work(job);
        } catch (error) {
          failed.push({ job, error: error instanceof Error ? error.message : String(error) });
        }
      }
    };
    await Promise.all(Array.from({ length: atOnce }, worker));
    return { failed, notReached: left };
  };

  const first = await pass(jobs);
  if (first.failed.length === 0 || Date.now() + retryAfterMs >= closesAt) return first;
  await sleep(retryAfterMs);
  const second = await pass(first.failed.map((f) => f.job));
  // A job the second try had no time for keeps the error of its first.
  const untried = first.failed.filter((f) => second.notReached.includes(f.job));
  return { failed: [...second.failed, ...untried], notReached: first.notReached };
}
