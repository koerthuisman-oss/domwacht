import type { LonLat } from "#lib/types";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";

/** a place in and around the province, where the app works */
export const place = (): fc.Arbitrary<LonLat> =>
  fc.record({
    lon: fc.double({ min: 4.5, max: 6, noNaN: true }),
    lat: fc.double({ min: 51.5, max: 52.6, noNaN: true }),
  });

/** a place anywhere away from the poles */
export const anyPlace = (): fc.Arbitrary<LonLat> =>
  fc.record({
    lon: fc.double({ min: -180, max: 180, noNaN: true }),
    lat: fc.double({ min: -80, max: 80, noNaN: true }),
  });

export const heading = () => fc.double({ min: 0, max: 360, maxExcluded: true, noNaN: true });
