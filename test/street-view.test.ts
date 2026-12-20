import { streetViewUrl } from "#lib/street-view";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

const point = fc.record({
  lon: fc.double({ min: 4.79, max: 5.63, noNaN: true }),
  lat: fc.double({ min: 51.85, max: 52.31, noNaN: true }),
  bearing: fc.double({ min: -1080, max: 1080, noNaN: true }),
});

test("street view opens at the middle of the map, as a compass heading", () => {
  fc.assert(
    fc.property(point, ({ lon, lat, bearing }) => {
      const url = new URL(streetViewUrl({ lon, lat, bearing }));
      expect(url.hostname).toBe("www.google.com");
      expect(url.searchParams.get("map_action")).toBe("pano");

      const [y = Number.NaN, x = Number.NaN] = (url.searchParams.get("viewpoint") ?? "")
        .split(",")
        .map(Number);
      expect(Math.abs(x - lon)).toBeLessThan(1e-5);
      expect(Math.abs(y - lat)).toBeLessThan(1e-5);

      const heading = Number(url.searchParams.get("heading"));
      expect(heading).toBeGreaterThanOrEqual(0);
      expect(heading).toBeLessThan(360);
      // the same way as the map, give or take the rounding
      const off = Math.abs(((heading - bearing) % 360) + 360) % 360;
      expect(Math.min(off, 360 - off)).toBeLessThanOrEqual(0.5);
    }),
  );
});
