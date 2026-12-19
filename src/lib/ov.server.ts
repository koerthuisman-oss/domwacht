import { bearing, distance, headingDifference } from "#lib/geo";
import { inRegion } from "#lib/region";
import type { LonLat, Vehicle, VehicleKind, VehiclePath } from "#lib/types";
import { fetchChanged } from "#lib/upstream.server";
import realtime from "gtfs-realtime-bindings";
import type { transit_realtime as gtfs } from "gtfs-realtime-bindings";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";
import routesJson from "./ov-routes.gen.json";
import shapesJson from "./ov-shapes.gen.json";
import stopsJson from "./ov-stops.gen.json";

const { FeedMessage } = realtime.transit_realtime;
const { ScheduleRelationship } = realtime.transit_realtime.TripUpdate.StopTimeUpdate;

// both made by `pnpm gtfs`

/** route id to line number, gtfs route type and operator */
const routes = v.parse(
  v.record(v.string(), v.tuple([v.string(), v.number(), v.string()])),
  routesJson,
);

/** stop id to where the stop is, for the stops in the region */
const stops = v.parse(v.record(v.string(), v.tuple([v.number(), v.number()])), stopsJson);

/** "route id:direction" to the road it takes in the region, as longitude, latitude pairs */
const shapes = v.parse(
  v.record(v.string(), v.array(v.tuple([v.number(), v.number()]))),
  shapesJson,
);

// Regional clipping can leave a gap where a route leaves and re-enters the map.
const maxSegmentLength = 5000;

interface Segment {
  line: number;
  index: number;
  start: LonLat;
  end: LonLat;
}

// Index segment bounds so long straight sections are searchable even far from vertices.
export class Grid {
  static readonly #latStep = 0.002;
  static readonly #lonStep = 0.004;
  readonly #cells = new Map<string, Array<Segment>>();

  constructor(lines: Array<Array<LonLat>>) {
    for (const [line, points] of lines.entries()) {
      for (const [index, start] of points.entries()) {
        const end = points[index + 1];
        if (!end || distance(start, end) > maxSegmentLength) {
          continue;
        }
        const segment = { line, index, start, end };
        for (
          let r = Grid.#row(Math.min(start.lat, end.lat));
          r <= Grid.#row(Math.max(start.lat, end.lat));
          r++
        ) {
          for (
            let c = Grid.#column(Math.min(start.lon, end.lon));
            c <= Grid.#column(Math.max(start.lon, end.lon));
            c++
          ) {
            const key = Grid.#key(r, c);
            const cell = this.#cells.get(key) ?? [];
            cell.push(segment);
            this.#cells.set(key, cell);
          }
        }
      }
    }
  }

  static #row = (lat: number) => Math.floor(lat / Grid.#latStep);
  static #column = (lon: number) => Math.floor(lon / Grid.#lonStep);
  static #key = (row: number, column: number) => `${row}:${column}`;

  /**
   * the nearest point within `radius` meters of `place`, at most 200. of points as near, the one
   * of the first line, then the first on it. `undefined` when there is none
   */
  nearest(place: LonLat, radius: number) {
    const row = Grid.#row(place.lat);
    const column = Grid.#column(place.lon);
    let best: { line: number; index: number; away: number; point: LonLat } | undefined;

    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) {
        for (const { line, index: base, start, end } of this.#cells.get(Grid.#key(r, c)) ?? []) {
          // Project in local coordinates, scaling longitude to latitude units.
          const scale = Math.cos((place.lat * Math.PI) / 180);
          const x = (end.lon - start.lon) * scale;
          const y = end.lat - start.lat;
          const dot = (place.lon - start.lon) * scale * x + (place.lat - start.lat) * y;
          const t = Math.max(0, Math.min(1, dot / (x * x + y * y || 1)));
          const index = base + t;
          const point = { lon: start.lon + (end.lon - start.lon) * t, lat: start.lat + y * t };
          const away = distance(place, point);

          if (
            away <= radius &&
            (!best ||
              away < best.away ||
              (away === best.away &&
                (line < best.line || (line === best.line && index < best.index))))
          ) {
            best = { line, index, away, point };
          }
        }
      }
    }

    return best;
  }
}

/** a stop further than this from its route's shape means the shape is of another variant */
const maxOffShape = 150;

/** the shapes as places, with their grid, made the first time a route needs its shape */
const shapeGrids = new Map<string, { points: Array<LonLat>; grid: Grid }>();

function shapeOf(key: string) {
  const known = shapeGrids.get(key);
  const shape = shapes[key];

  if (known || !shape) {
    return known;
  }

  const points = shape.map(([lon, lat]) => ({ lon, lat }));
  const made = { points, grid: new Grid([points]) };
  shapeGrids.set(key, made);
  return made;
}

/** the tracks in the region: the shapes of the train routes (gtfs route type 2) */
const rails = Object.entries(shapes)
  .filter(([key]) => routes[key.split(":")[0] ?? ""]?.[1] === 2)
  .map(([, shape]) => shape.map(([lon, lat]) => ({ lon, lat })));

const railGrid = new Grid(rails);

/** a train further than this from every track stays at its last fix */
const maxOffRails = 200;

const kinds = new Map<number, VehicleKind>([
  [0, "tram"],
  [1, "metro"],
  [2, "train"],
  [3, "bus"],
  [4, "ferry"],
]);

/** a gps fix older than this is from a vehicle that stopped sending, so it's left out */
const maxGpsAge = 5 * 60_000;

interface StopTime {
  place: LonLat;
  arriveAt: number;
  departAt: number;
  delay: number | null;
}

/** the line number, kind and operator of a route */
function describeRoute(routeId: string | null | undefined) {
  const [line, type, operator] = routes[routeId ?? ""] ?? ["?", 3, "?"];
  return { line, kind: kinds.get(type) ?? "bus", operator };
}

export function routePath(
  routeId: string | null | undefined,
  direction: number | null | undefined,
  from: LonLat,
  to: LonLat,
) {
  let held = from;
  let bestDistance = Infinity;
  for (const dir of [direction ?? 0, direction === 1 ? 0 : 1]) {
    const shape = shapeOf(`${routeId ?? ""}:${dir}`);
    const start = shape?.grid.nearest(from, maxOffShape);
    if (!shape || !start) {
      continue;
    }
    if (start.away < bestDistance) {
      held = start.point;
      bestDistance = start.away;
    }
    const end = shape.grid.nearest(to, maxOffShape);
    if (!end || end.index < start.index) {
      continue;
    }
    const via = shape.points.slice(Math.floor(start.index) + 1, Math.ceil(end.index));
    const points = [start.point, ...via, end.point];
    if (points.some((point, i) => distance(points[i - 1] ?? point, point) > maxSegmentLength)) {
      continue;
    }
    return { from: start.point, via, to: end.point };
  }
  return { from: held, via: [], to: held };
}

export function railPath(fix: LonLat, heading: number, meters: number) {
  const nearest = railGrid.nearest(fix, maxOffRails);
  const rail = rails[nearest?.line ?? -1];

  if (!nearest || !rail) {
    return { from: fix, via: [], to: fix };
  }

  const { index, point: from } = nearest;

  // the way along the track that matches the train's heading. at the end of the track, a train
  // that heads off it stays there instead of turning back
  const ahead = rail[Math.floor(index) + 1];
  const behind = rail[Math.ceil(index) - 1];
  const forward = ahead
    ? headingDifference(bearing(from, ahead), heading) < 90
    : !behind || headingDifference(bearing(from, behind), heading) >= 90;
  const step = forward ? 1 : -1;

  const via: Array<LonLat> = [];
  let left = meters;
  let at = from;

  for (
    let next = forward ? Math.floor(index) + 1 : Math.ceil(index) - 1;
    next >= 0 && next < rail.length;
    next += step
  ) {
    const point = rail[next];

    if (!point) {
      break;
    }

    const leg = distance(at, point);

    if (leg > maxSegmentLength) {
      break;
    }
    if (leg === 0) {
      continue;
    }
    if (leg >= left) {
      const share = left / leg;
      return {
        from,
        via,
        to: {
          lon: at.lon + (point.lon - at.lon) * share,
          lat: at.lat + (point.lat - at.lat) * share,
        },
      };
    }

    via.push(point);
    left -= leg;
    at = point;
  }

  // the track ends in the region, the train stops there on the map
  return { from, via, to: at };
}

/** the last version of each realtime feed, by its etag. ovapi writes them once a minute */
const latestFeeds = new Map<string, { etag: string; feed: gtfs.FeedMessage }>();

async function readFeed(name: "vehiclePositions" | "tripUpdates") {
  const known = latestFeeds.get(name);
  const response = await fetchChanged(`https://gtfs.ovapi.nl/nl/${name}.pb`, known?.etag);

  if (!response) {
    return known?.feed ?? FeedMessage.create();
  }

  const feed = FeedMessage.decode(new Uint8Array(await response.arrayBuffer()));
  const etag = response.headers.get("etag");

  if (etag) {
    latestFeeds.set(name, { etag, feed });
  }

  return feed;
}

/** gtfs times are in seconds, as a number or a protobuf long */
function toMs(seconds: gtfs.IFeedHeader["timestamp"]) {
  if (seconds === null || seconds === undefined) {
    return null;
  }

  // Number() of a long writes it out as text and reads that back, slowly
  return (typeof seconds === "number" ? seconds : seconds.toNumber()) * 1000;
}

/** the stops of a trip in the region that it doesn't skip, with their expected times */
function stopTimes(update: gtfs.ITripUpdate) {
  return (update.stopTimeUpdate ?? []).flatMap((stop): Array<StopTime> => {
    // most stops of the country are outside the region, so those are left out first
    const [lon, lat] = stops[stop.stopId ?? ""] ?? [];
    if (lon === undefined || lat === undefined) {
      return [];
    }

    const arriveAt = toMs(stop.arrival?.time) ?? toMs(stop.departure?.time);
    const departAt = toMs(stop.departure?.time) ?? arriveAt;

    if (
      arriveAt === null ||
      departAt === null ||
      stop.scheduleRelationship === ScheduleRelationship.SKIPPED
    ) {
      return [];
    }

    return [
      {
        place: { lon, lat },
        arriveAt,
        departAt,
        delay: stop.arrival?.delay ?? stop.departure?.delay ?? null,
      },
    ];
  });
}

/**
 * the leg a trip is on at `now`: driving between two stops, or waiting at one. `undefined`
 * before it leaves its first stop in the region, and after its last
 */
function legAt(
  times: Array<StopTime>,
  now: number,
): { path: VehiclePath; next: StopTime } | undefined {
  for (const [index, stop] of times.entries()) {
    const previous = times[index - 1];

    if (now < stop.arriveAt) {
      if (!previous) {
        return undefined;
      }

      const path = {
        from: previous.place,
        via: [],
        to: stop.place,
        departAt: previous.departAt,
        arriveAt: stop.arriveAt,
      };

      return { path, next: stop };
    }

    if (now <= stop.departAt) {
      const path = {
        from: stop.place,
        via: [],
        to: stop.place,
        departAt: stop.arriveAt,
        arriveAt: stop.departAt,
      };

      return { path, next: stop };
    }
  }

  return undefined;
}

/**
 * every bus, tram and metro in the region. a vehicle with a recent gps fix drives from there to
 * its next stop. one without drives between the stops its times put it between, like the
 * departure boards do
 */
export async function loadVehicles(): Promise<Array<Vehicle>> {
  const [positions, updates] = await Promise.all([
    readFeed("vehiclePositions"),
    readFeed("tripUpdates"),
  ]);
  const now = Date.now();

  const fixes = new Map(
    positions.entity.flatMap((entity) => {
      const { position, timestamp, trip } = entity.vehicle ?? {};
      const seenAt = toMs(timestamp);

      if (!position || seenAt === null || now - seenAt > maxGpsAge) {
        return [];
      }

      const place = { lon: position.longitude, lat: position.latitude };
      return [[entity.id, { place, seenAt, direction: trip?.directionId, routeId: trip?.routeId }]];
    }),
  );

  const vehicles = updates.entity.flatMap((entity): Array<Vehicle> => {
    const { tripUpdate } = entity;
    if (!tripUpdate) {
      return [];
    }

    const leg = legAt(stopTimes(tripUpdate), now);
    const fix = fixes.get(entity.id);
    fixes.delete(entity.id);

    if (!leg) {
      return [];
    }

    const { routeId, directionId } = tripUpdate.trip;
    // from the gps fix, or from the last stop, to the next stop
    const { from, to, departAt, arriveAt } = fix
      ? { from: fix.place, to: leg.next.place, departAt: fix.seenAt, arriveAt: leg.next.arriveAt }
      : leg.path;

    const path: VehiclePath = {
      ...routePath(routeId, directionId, from, to),
      departAt,
      arriveAt,
    };

    return [
      {
        id: entity.id,
        ...describeRoute(tripUpdate.trip.routeId),
        path,
        delay: leg.next.delay,
        estimated: !fix,
      },
    ];
  });

  // gps fixes without a trip in the feed stay where they were seen
  for (const [id, { place, seenAt, routeId, direction }] of fixes) {
    if (inRegion(place.lon, place.lat)) {
      vehicles.push({
        id,
        ...describeRoute(routeId),
        path: {
          ...routePath(routeId, direction, place, place),
          departAt: seenAt,
          arriveAt: seenAt,
        },
        delay: null,
        estimated: false,
      });
    }
  }

  return vehicles;
}
