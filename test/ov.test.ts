import { bearing, distance, headingDifference } from "#lib/geo";
import routesJson from "../src/lib/ov-routes.gen.json";
import shapesJson from "../src/lib/ov-shapes.gen.json";
import { railPath, viaShape } from "#lib/ov.server";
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

/** the first version of viaShape, a scan of every point. the fast one has to agree with it */
function reference(points: Array<LonLat>, from: LonLat, to: LonLat) {
  const nearest = (at: LonLat) => {
    let best = { index: -1, away: Infinity };
    for (const [index, point] of points.entries()) {
      const away = distance(at, point);
      if (away < best.away) {
        best = { index, away };
      }
    }
    return best;
  };

  const start = nearest(from);
  const end = nearest(to);

  if (start.away > 150 || end.away > 150 || start.index >= end.index) {
    return [];
  }

  return points.slice(start.index + 1, end.index);
}

/** a place on or near a shape, where the vehicles are */
const onShape = (points: Array<LonLat>) =>
  fc
    .tuple(
      fc.nat(points.length - 1),
      fc.double({ min: -0.003, max: 0.003, noNaN: true }),
      fc.double({ min: -0.003, max: 0.003, noNaN: true }),
    )
    .map(([index, dLon, dLat]) => ({
      lon: points[index]!.lon + dLon,
      lat: points[index]!.lat + dLat,
    }));

const shape = () => fc.constantFrom(...shapes);

test("viaShape gives the points of the shape between two places, as a full scan does", () => {
  fc.assert(
    fc.property(
      shape().chain((s) =>
        fc.tuple(fc.constant(s), onShape(s.points), fc.oneof(onShape(s.points), place())),
      ),
      ([{ key, points }, from, to]) => {
        const [route, direction] = key.split(":");
        expect(viaShape(route, Number(direction), from, to)).toEqual(reference(points, from, to));
      },
    ),
    { numRuns: 500 },
  );
});

test("viaShape gives nothing for a route without a shape", () => {
  fc.assert(
    fc.property(place(), place(), (from, to) => {
      expect(viaShape("no such route", 0, from, to)).toEqual([]);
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

test("a train far from any track goes straight on", () => {
  fc.assert(
    fc.property(heading(), fc.double({ min: 0, max: 3000, noNaN: true }), (h, meters) => {
      const sea = { lon: 4.0, lat: 52.3 };
      const { via, to } = railPath(sea, h, meters);
      expect(via).toEqual([]);
      expect(Math.abs(distance(sea, to) - meters)).toBeLessThan(1);
    }),
  );
});
