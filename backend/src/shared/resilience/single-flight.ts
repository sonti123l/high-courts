/**
 * Shares work that is already under way: while `work` for a key runs on this server, everyone
 * asking for the same key gets that one answer (or error) instead of starting it again.
 */
export function singleFlight<T>() {
  const running = new Map<string, Promise<T>>();
  return (key: string, work: () => Promise<T>): Promise<T> => {
    const inFlight = running.get(key);
    if (inFlight) return inFlight;
    const started = work().finally(() => running.delete(key));
    running.set(key, started);
    return started;
  };
}
