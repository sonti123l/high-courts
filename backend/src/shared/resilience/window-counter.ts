/** Counters are swept once there are this many, so a flood of addresses cannot fill the memory. */
const SWEEP_AT = 5000;

/** Counts uses per key in fixed windows of time, in memory. */
export class WindowCounter {
  private readonly windows = new Map<string, { used: number; endsAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Counts one use. Returns 0 if it is allowed, else the seconds until the key may go on. */
  take(key: string): number {
    const now = this.now();
    if (this.windows.size >= SWEEP_AT) this.sweep(now);
    let window = this.windows.get(key);
    if (!window || window.endsAt <= now) {
      window = { used: 0, endsAt: now + this.windowMs };
      this.windows.set(key, window);
    }
    if (window.used >= this.max) return Math.ceil((window.endsAt - now) / 1000);
    window.used++;
    return 0;
  }

  private sweep(now: number): void {
    for (const [key, window] of this.windows) if (window.endsAt <= now) this.windows.delete(key);
  }
}
