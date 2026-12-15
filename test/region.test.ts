import { airQualityColor, occupancyColor } from "#lib/palette";
import { bounds, center, inRegion } from "#lib/region";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

test("the center is in the region", () => {
  expect(inRegion(...center)).toBe(true);
});

const margin = () => fc.double({ min: 0, max: 1, noNaN: true });

test("a wider margin never leaves a place out", () => {
  fc.assert(
    fc.property(
      fc.double({ min: 4, max: 6.5, noNaN: true }),
      fc.double({ min: 51, max: 53, noNaN: true }),
      margin(),
      margin(),
      (lon, lat, a, b) => {
        const [small, large] = a <= b ? [a, b] : [b, a];
        if (inRegion(lon, lat, small)) {
          expect(inRegion(lon, lat, large)).toBe(true);
        }
      },
    ),
  );
});

test("the corners of the bounds are in the region", () => {
  const [west, south, east, north] = bounds;
  for (const [lon, lat] of [
    [west, south],
    [east, north],
    [west, north],
    [east, south],
  ] as const) {
    expect(inRegion(lon, lat)).toBe(true);
  }
});

test("the air quality color only gets worse as the index goes up", () => {
  const order = ["#4fc3f7", "#ffd54f", "#ff9800", "#f44336", "#a020f0"];

  fc.assert(
    fc.property(fc.integer({ min: 1, max: 11 }), fc.integer({ min: 1, max: 11 }), (a, b) => {
      const [low, high] = a <= b ? [a, b] : [b, a];
      expect(order.indexOf(airQualityColor(low))).toBeLessThanOrEqual(
        order.indexOf(airQualityColor(high)),
      );
    }),
  );
});

test("the occupancy color only gets better as more places are free", () => {
  const order = ["#ff3b5c", "#ffb02e", "#7dff7a"];

  fc.assert(
    fc.property(fc.nat(5000), fc.nat(5000), fc.nat(5000), (capacity, a, b) => {
      const [fewer, more] = a <= b ? [a, b] : [b, a];
      expect(order.indexOf(occupancyColor(fewer, capacity))).toBeLessThanOrEqual(
        order.indexOf(occupancyColor(more, capacity)),
      );
    }),
  );
});
