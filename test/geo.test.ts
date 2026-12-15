import { bearing, distance, headingDifference, offset } from "#lib/geo";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";
import { anyPlace, heading, place } from "./arbitraries";

const halfEarth = Math.PI * 6_371_000;

test("distance is a metric: zero to itself, symmetric, not negative, at most half the earth", () => {
  fc.assert(
    fc.property(anyPlace(), anyPlace(), (a, b) => {
      const ab = distance(a, b);
      expect(distance(a, a)).toBe(0);
      expect(ab).toBeGreaterThanOrEqual(0);
      expect(ab).toBeCloseTo(distance(b, a), 6);
      expect(ab).toBeLessThanOrEqual(halfEarth + 1e-6);
    }),
  );
});

test("distance keeps the triangle inequality", () => {
  fc.assert(
    // a meter of slack: near the antipode asin is close to 1, and loses about a centimeter
    fc.property(anyPlace(), anyPlace(), anyPlace(), (a, b, c) => {
      expect(distance(a, c)).toBeLessThanOrEqual(distance(a, b) + distance(b, c) + 1);
    }),
  );
});

test("bearing is in [0, 360)", () => {
  fc.assert(
    fc.property(anyPlace(), anyPlace(), (a, b) => {
      const result = bearing(a, b);
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThan(360);
    }),
  );
});

test("offset goes the asked distance in the asked direction, in the region", () => {
  fc.assert(
    fc.property(
      place(),
      heading(),
      fc.double({ min: 10, max: 5000, noNaN: true }),
      (from, h, m) => {
        const to = offset(from, h, m);
        expect(Math.abs(distance(from, to) - m) / m).toBeLessThan(0.005);
        expect(headingDifference(bearing(from, to), h)).toBeLessThan(0.5);
      },
    ),
  );
});

test("headingDifference is in [0, 180], symmetric, and the same a full turn on", () => {
  const anyHeading = fc.double({ min: -2000, max: 2000, noNaN: true });

  fc.assert(
    fc.property(anyHeading, anyHeading, fc.integer({ min: -3, max: 3 }), (a, b, turns) => {
      const difference = headingDifference(a, b);
      expect(difference).toBeGreaterThanOrEqual(0);
      expect(difference).toBeLessThanOrEqual(180);
      expect(difference).toBeCloseTo(headingDifference(b, a), 4);
      expect(difference).toBeCloseTo(headingDifference(a + turns * 360, b), 4);
    }),
  );
});
