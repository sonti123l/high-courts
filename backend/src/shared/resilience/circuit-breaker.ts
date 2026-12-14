import { HttpError } from "../http/http-error.js";

interface Circuit {
  /** Failures in a row. */
  failures: number;
  openUntil: number;
  /** One request is finding out whether the site is back. */
  probing: boolean;
}

export interface BreakerOptions {
  /** Failures in a row before requests stop going out. */
  failures: number;
  /** How long they stop for, before one request tries again. */
  openMs: number;
  now?: () => number;
}

/**
 * Stops asking a site that is down. A site that does not answer holds every visitor for the whole
 * timeout (45 s), and the requests pile up on it. After a few failures in a row, further requests
 * fail at once, so the visitor gets the saved copy or the other source straight away. When the
 * pause ends, one request goes out: if it succeeds everything flows again, if not the pause restarts.
 *
 * Kept per server instance: each one learns within a few requests, with no database trip per request.
 */
export class CircuitBreaker {
  private readonly circuits = new Map<string, Circuit>();
  private readonly now: () => number;

  constructor(private readonly options: BreakerOptions) {
    this.now = options.now ?? Date.now;
  }

  /** Runs `work` for `key` (a host), or throws at once while that key is paused. */
  async run<T>(key: string, work: () => Promise<T>): Promise<T> {
    const circuit = this.circuits.get(key);
    const tripped = circuit !== undefined && circuit.failures >= this.options.failures;
    if (tripped) {
      if (circuit.probing || this.now() < circuit.openUntil) {
        throw new HttpError(502, `Could not open ${key}: it has not been answering`);
      }
      circuit.probing = true;
    }
    try {
      const result = await work();
      this.circuits.delete(key);
      return result;
    } catch (error) {
      this.recordFailure(key);
      throw error;
    } finally {
      if (tripped) circuit.probing = false;
    }
  }

  private recordFailure(key: string): void {
    const circuit = this.circuits.get(key) ?? { failures: 0, openUntil: 0, probing: false };
    circuit.failures++;
    if (circuit.failures >= this.options.failures) {
      circuit.openUntil = this.now() + this.options.openMs;
      console.warn(`[circuit] ${key}: ${circuit.failures} failures in a row, paused ${this.options.openMs / 1000} s`);
    }
    this.circuits.set(key, circuit);
  }
}
