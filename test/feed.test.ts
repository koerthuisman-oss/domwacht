import { Feed } from "#lib/feed.server";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { afterEach, expect, test, vi } from "vite-plus/test";

afterEach(() => {
  vi.restoreAllMocks();
});

const interval = 1000;

type Step = { kind: "read" } | { kind: "wait"; ms: number } | { kind: "answer"; ok: boolean };

const step = (): fc.Arbitrary<Step> =>
  fc.oneof(
    fc.constant({ kind: "read" as const }),
    fc.record({ kind: fc.constant("wait" as const), ms: fc.integer({ min: 0, max: 2500 }) }),
    fc.record({ kind: fc.constant("answer" as const), ok: fc.boolean() }),
  );

/** the load the upstream has not answered yet */
interface Upstream {
  pending?: { resolve: (value: number) => void; reject: (error: Error) => void } | undefined;
}

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

test("one load at a time, at most one per interval, and reads see the latest answer", async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(step(), { maxLength: 40 }), async (steps) => {
      let clock = 1_000_000;
      vi.spyOn(Date, "now").mockImplementation(() => clock);

      const upstream: Upstream = {};
      const startedAt: Array<number> = [];
      let answers = 0;
      let lastGood: number | undefined;
      let lastFailed = false;
      let overlapped = false;

      const feed = new Feed(interval, () => {
        // an expect here would throw into the feed, which catches what a load throws
        overlapped ||= upstream.pending !== undefined;
        startedAt.push(clock);
        return new Promise<number>((resolve, reject) => {
          upstream.pending = { resolve, reject };
        });
      });

      const reads: Array<Promise<unknown>> = [];

      for (const s of steps) {
        if (s.kind === "wait") {
          clock += s.ms;
        } else if (s.kind === "answer" && upstream.pending) {
          const { pending } = upstream;
          upstream.pending = undefined;
          answers++;

          if (s.ok) {
            lastGood = answers;
            lastFailed = false;
            pending.resolve(answers);
          } else {
            lastFailed = lastGood !== undefined;
            pending.reject(new Error("down"));
          }

          await settle();
        } else if (s.kind === "read") {
          const read = feed.read();
          reads.push(read.catch(() => undefined));

          // a value is there, so the read answers right away with it
          if (lastGood !== undefined) {
            const snapshot = await read;
            expect(snapshot.data).toBe(lastGood);
            expect(snapshot.failing).toBe(lastFailed);
          }
        }
      }

      expect(overlapped).toBe(false);

      for (const [index, at] of startedAt.entries()) {
        if (index > 0) {
          expect(at - startedAt[index - 1]!).toBeGreaterThanOrEqual(interval);
        }
      }

      upstream.pending?.reject(new Error("end"));
      await Promise.all(reads);
    }),
    // a failure after a success takes a read, an answer, a wait, a read and an answer first
    { numRuns: 2000 },
  );
});

test("the first read fails when the first load fails", async () => {
  const feed = new Feed(interval, () => Promise.reject(new Error("down")));
  await expect(feed.read()).rejects.toThrow("the upstream failed");
});
