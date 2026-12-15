import { distance } from "#lib/geo";
import type { LonLat, VehiclePath } from "#lib/types";
import { positionAt } from "#lib/vehicle-path";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";
import { place } from "./arbitraries";

const path = (): fc.Arbitrary<VehiclePath> =>
  fc
    .record({
      from: place(),
      via: fc.array(place(), { maxLength: 6 }),
      to: place(),
      departAt: fc.integer({ min: 0, max: 1e6 }),
      duration: fc.integer({ min: 1, max: 1e6 }),
    })
    .map(({ from, via, to, departAt, duration }) => ({
      from,
      via,
      to,
      departAt,
      arriveAt: departAt + duration,
    }));

/**
 * the places along the line `point` can be at, as the distance from the start. a line that
 * crosses itself has more than one
 */
function along({ from, via, to }: VehiclePath, point: LonLat) {
  const line = [from, ...via, to];
  const at: Array<number> = [];
  let before = 0;

  for (let index = 1; index < line.length; index++) {
    const start = line[index - 1]!;
    const end = line[index]!;
    const leg = distance(start, end);

    // positionAt goes straight between the coordinates, which bends away from the great circle
    // as a leg gets longer: about a meter on a leg of 85 km, the longest this test makes
    if (distance(start, point) + distance(point, end) - leg < 1 + leg / 10_000) {
      at.push(before + distance(start, point));
    }

    before += leg;
  }

  return at;
}

const near = (a: LonLat, b: LonLat) => distance(a, b) < 1e-6;

test("before it leaves it is at from, after it arrives at to", () => {
  fc.assert(
    fc.property(path(), fc.integer({ min: 0, max: 1e6 }), (p, early) => {
      expect(near(positionAt(p, p.departAt - early), p.from)).toBe(true);
      expect(near(positionAt(p, p.arriveAt + early), p.to)).toBe(true);
    }),
  );
});

test("a path that takes no time is at to", () => {
  fc.assert(
    fc.property(path(), fc.integer(), (p, time) => {
      expect(positionAt({ ...p, arriveAt: p.departAt }, time)).toEqual(p.to);
    }),
  );
});

const share = () => fc.double({ min: 0, max: 1, noNaN: true });

test("it is always on the line, and never goes back along it", () => {
  fc.assert(
    fc.property(path(), share(), share(), (p, s, t) => {
      const [early, late] = s <= t ? [s, t] : [t, s];
      const time = (part: number) => p.departAt + part * (p.arriveAt - p.departAt);
      const first = along(p, positionAt(p, time(early)));
      const second = along(p, positionAt(p, time(late)));

      expect(first.length).toBeGreaterThan(0);
      expect(Math.max(...second)).toBeGreaterThanOrEqual(Math.min(...first) - 1);
    }),
  );
});
