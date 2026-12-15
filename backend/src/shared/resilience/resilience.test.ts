import assert from "node:assert/strict";
import { test } from "node:test";
import { CircuitBreaker } from "./circuit-breaker.js";
import { runBatch } from "./job-batch.js";
import { singleFlight } from "./single-flight.js";
import { WindowCounter } from "./window-counter.js";

const down = async () => {
  throw new Error("timeout");
};

test("single flight: the same key runs once, and again after it ends", async () => {
  const share = singleFlight<number>();
  let runs = 0;
  const work = async () => ++runs;
  assert.deepEqual(await Promise.all([share("a", work), share("a", work), share("b", work)]), [1, 1, 2]);
  assert.equal(await share("a", work), 3);
});

test("single flight: a failure reaches everyone and is not remembered", async () => {
  const share = singleFlight<string>();
  const results = await Promise.allSettled([share("a", down), share("a", down)]);
  assert.ok(results.every((r) => r.status === "rejected"));
  assert.equal(await share("a", async () => "ok"), "ok");
});

test("circuit: pauses a failing key only, then lets one probe through", async () => {
  let now = 0;
  const breaker = new CircuitBreaker({ failures: 2, openMs: 1000, now: () => now });
  let asked = 0;
  const failing = async () => {
    asked++;
    return down();
  };
  for (let i = 0; i < 2; i++) await assert.rejects(breaker.run("x", failing), /timeout/);
  await assert.rejects(breaker.run("x", failing), /has not been answering/);
  assert.equal(asked, 2);
  assert.equal(await breaker.run("y", async () => "fine"), "fine");

  now = 1000;
  const probes = await Promise.allSettled([breaker.run("x", failing), breaker.run("x", failing)]);
  assert.equal(asked, 3, "only one request finds out whether the site is back");
  assert.ok(probes.every((p) => p.status === "rejected"));
  await assert.rejects(breaker.run("x", failing), /has not been answering/);

  now = 2000;
  assert.equal(await breaker.run("x", async () => "back"), "back");
  await assert.rejects(breaker.run("x", failing), /timeout/);
  assert.equal(await breaker.run("x", async () => "still open to requests"), "still open to requests");
});

test("circuit: cancelled requests and failures the caller excludes are not counted", async () => {
  const breaker = new CircuitBreaker({ failures: 1, openMs: 1000, now: () => 0 });
  const cancelled = async () => {
    throw Object.assign(new Error("aborted"), { name: "AbortError" });
  };
  await assert.rejects(breaker.run("x", cancelled), /aborted/);
  await assert.rejects(
    breaker.run("x", down, () => false),
    /timeout/,
  );
  assert.equal(await breaker.run("x", async () => "still open"), "still open");
});

test("window counter: limits each key and starts again in the next window", () => {
  let now = 0;
  const counter = new WindowCounter(2, 10_000, () => now);
  assert.deepEqual([counter.take("a"), counter.take("a"), counter.take("a"), counter.take("b")], [0, 0, 10, 0]);
  now = 10_000;
  assert.equal(counter.take("a"), 0);
});

test("batch: a failed job gets one more try, and only still-failing ones are reported", async () => {
  const tries: Record<string, number> = {};
  const work = async (job: string) => {
    tries[job] = (tries[job] ?? 0) + 1;
    if (job === "dead" || (job === "shaky" && tries[job] === 1)) throw new Error("timeout");
  };
  const result = await runBatch(["ok", "shaky", "dead"], work, { atOnce: 2, startWindowMs: 5000, retryAfterMs: 5 });
  assert.deepEqual(tries, { ok: 1, shaky: 2, dead: 2 });
  assert.deepEqual(result, { failed: [{ job: "dead", error: "timeout" }], notReached: [] });
});

test("batch: starts nothing after the window closes", async () => {
  const slow = () => new Promise<void>((resolve) => setTimeout(resolve, 30));
  const result = await runBatch([1, 2, 3], slow, { atOnce: 1, startWindowMs: 20, retryAfterMs: 5 });
  assert.deepEqual(result, { failed: [], notReached: [2, 3] });
});
