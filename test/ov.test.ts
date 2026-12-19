import { bearing, distance, headingDifference } from "#lib/geo";
import routesJson from "../src/lib/ov-routes.gen.json";
import shapesJson from "../src/lib/ov-shapes.gen.json";
import { Grid, railPath, routePath } from "#lib/ov.server";
import type { LonLat } from "#lib/types";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";
import { expect, test } from "vite-plus/test";
import { heading, place } from "./arbitraries";

const routes = v.parse(
  v.record(v.string(), v.tuple([v.string(), v.number(), v.string()])),
  routesJson,
);
const shapes = Object.entries(
  v.parse(v.record(v.string(), v.array(v.tuple([v.number(), v.number()]))), shapesJson),
).map(([key, shape]) => ({ key, points: shape.map(([lon, lat]) => ({ lon, lat })) }));
const rails = shapes.filter(({ key }) => routes[key.split(":")[0] ?? ""]?.[1] === 2);

test("snap to the middle of a long segment even when both vertices are out of range", () => {
  const grid = new Grid([
    [
      { lon: 5, lat: 52 },
      { lon: 5.02, lat: 52 },
    ],
  ]);
  expect(grid.nearest({ lon: 5.01, lat: 52.0001 }, 150)?.point).toEqual({ lon: 5.01, lat: 52 });
});

const midpoint = (x: LonLat, y: LonLat) => ({
  lon: (x.lon + y.lon) / 2,
  lat: (x.lat + y.lat) / 2,
});

test("route paths retain corners between projected endpoints", () => {
  const shape = shapes.find(({ points }) => points.length > 4)!;
  const [route, dir] = shape.key.split(":");
  const [a, b, c] = shape.points;
  const from = midpoint(a!, b!);
  const to = midpoint(b!, c!);
  const path = routePath(route, Number(dir), from, to);
  expect(path.via).toEqual([b]);
  expect(distance(path.from, from)).toBeLessThan(0.01);
  expect(distance(path.to, to)).toBeLessThan(0.01);
});

test("a missing shape holds the last position", () => {
  fc.assert(
    fc.property(place(), place(), (from, to) => {
      expect(routePath("no such route", 0, from, to)).toEqual({ from, via: [], to: from });
    }),
  );
});

const railPoint = () =>
  fc.constantFrom(...rails).chain(({ points }) =>
    // the ends of a track, where a train can run out of it, as often as any other point
    fc
      .oneof(fc.constant(0), fc.constant(points.length - 1), fc.nat(points.length - 1))
      .map((index) => ({ points, index })),
  );

test("a train on the track goes the way it heads, and no further than it can", () => {
  fc.assert(
    fc.property(
      railPoint(),
      fc.boolean(),
      fc.double({ min: -20, max: 20, noNaN: true }),
      fc.double({ min: 0, max: 3000, noNaN: true }),
      ({ points, index }, backwards, jitter, meters) => {
        const from = points[index]!;
        const ahead = points[index + (backwards ? -1 : 1)];
        const behind = points[index + (backwards ? 1 : -1)];
        // the way the track goes on there, or, at its end, the way it came in
        const way = ahead ? bearing(from, ahead) : behind ? bearing(behind, from) : 0;
        fc.pre(!ahead || distance(from, ahead) > 1);
        fc.pre(ahead !== undefined || behind !== undefined);

        const { via, to } = railPath(from, (way + jitter + 360) % 360, meters);
        const line = [from, ...via, to];
        const length = line.slice(1).reduce((sum, point, i) => sum + distance(line[i]!, point), 0);
        const first = line.find((point) => distance(from, point) > 1);

        expect(length).toBeLessThanOrEqual(meters + 1);
        if (first) {
          expect(headingDifference(bearing(from, first), way)).toBeLessThan(90);
        }
      },
    ),
    { numRuns: 1000 },
  );
});

test("a train far from any track holds its position", () => {
  fc.assert(
    fc.property(heading(), fc.double({ min: 0, max: 3000, noNaN: true }), (h, meters) => {
      const sea = { lon: 4.0, lat: 52.3 };
      const { via, to } = railPath(sea, h, meters);
      expect(via).toEqual([]);
      expect(to).toEqual(sea);
    }),
  );
});
